"""Offline campaign API checks using synthetic records only."""
import asyncio
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest

import app
from ai_review import validate
from live import prepare


ORIGIN = "http://testserver"
HEADERS = {"origin": ORIGIN, "x-proofreach": "local"}
FORM = dict(seller="Corgi", offering="insurance for startups", target="US startups",
            stage="any", mode="saved")


def prospect(company="Aster", stage="seed", us=True):
    location = "Boston, MA, USA" if us else "Toronto, Ontario, Canada"
    return dict(company=company, stage=stage, location=location,
                hq=f"{company} is headquartered in {location}.",
                date="2026-12-10", amount="$5 million",
                domain=f"{company.lower()}.invalid",
                url=f"https://{company.lower()}.invalid/news",
                excerpt=f"{company} announced a completed $5 million {stage} round.",
                question="Would you like an overview?", note="Funding announcement")


def saved_rows():
    records = [prospect(), prospect("Birch", "Series A"), prospect("Cedar", us=False)]
    for record in records:
        record.update(us="USA" in record["location"], raw=[record["excerpt"], record["hq"]])
    rows = prepare(dict(order_id="synthetic", results=records))
    for row in rows:
        row["review"] = dict(verdict="queue", reason="Prior Corgi review")
    return rows


@pytest.fixture(autouse=True)
def model(monkeypatch):
    def login(command, **kwargs):
        assert command == ["codex", "login", "status"]
        return SimpleNamespace(stdout="", stderr="Logged in using ChatGPT", returncode=0)

    def review(prompt, cases):
        decisions = [dict(id=c["id"], verdict="hold", reason="Fresh review") for c in cases]
        return validate({"reviews": decisions}, [c["id"] for c in cases])

    mocks = SimpleNamespace(login=Mock(side_effect=login), generate=Mock(return_value=[]),
                            review=Mock(side_effect=review))
    monkeypatch.setattr(app.subprocess, "run", mocks.login)
    monkeypatch.setattr(app, "generate", mocks.generate)
    monkeypatch.setattr(app, "review", mocks.review)
    monkeypatch.setattr(app, "saved", saved_rows)
    return mocks


def post(headers=HEADERS, **changes):
    async def request():
        transport = httpx.ASGITransport(app=app.app)
        async with httpx.AsyncClient(transport=transport, base_url=ORIGIN,
                                     trust_env=False) as client:
            return await client.post("/api/prospects", json=FORM | changes, headers=headers)
    return asyncio.run(request())


def results(**changes):
    response = post(**changes)
    assert response.status_code == 200
    return response.json()["rows"]


@pytest.mark.parametrize("field", FORM)
def test_blank_field(model, field):
    assert post(**{field: " \t "}).status_code == 422
    model.login.assert_not_called()


@pytest.mark.parametrize("headers", [
    {"x-proofreach": "local"}, {"origin": ORIGIN},
    HEADERS | {"origin": "https://outside.invalid"}, HEADERS | {"x-proofreach": "other"},
])
def test_local_only(model, headers):
    assert post(headers=headers, mode="web").status_code == 403
    model.login.assert_not_called()


@pytest.mark.parametrize("mode", ["saved", "write", "web"])
@pytest.mark.parametrize("stage,expected", [
    ("seed", ["Aster"]), ("Series A", ["Birch"]), ("any", ["Aster", "Birch"]),
])
def test_us_stage_filters(model, mode, stage, expected):
    if mode == "web":
        model.generate.return_value = [prospect(), prospect("Birch", "Series A"),
                                       prospect("Cedar", us=False)]
    elif mode == "write":
        model.generate.return_value = [dict(id=r["id"], question="Interested?", note="New")
                                       for r in saved_rows()]
    rows = results(mode=mode, stage=stage)
    if mode == "saved":
        model.login.assert_not_called()
        model.generate.assert_not_called()
        model.review.assert_not_called()
    assert [r["company"] for r in rows if not r.get("block")] == expected
    assert not any(r["company"] == "Cedar" and r["us"] for r in rows)


@pytest.mark.parametrize("mode", ["write", "web"])
def test_no_matches(model, mode):
    assert results(mode=mode) == []
    model.login.assert_called_once()
    model.generate.assert_called_once()
    model.review.assert_not_called()


@pytest.mark.parametrize("mode", ["write", "web"])
def test_login_required(model, mode):
    model.login.side_effect = None
    model.login.return_value = SimpleNamespace(stdout="", stderr="Signed out", returncode=1)
    assert post(mode=mode).status_code == 503
    model.generate.assert_not_called()
    model.review.assert_not_called()


def test_saved_cannot_relabel_corgi(model):
    assert post(seller="Delta").status_code == 400
    model.login.assert_not_called()


@pytest.mark.parametrize("mode", ["write", "web"])
def test_changed_seller_requires_fresh_review(model, mode):
    draft = dict(id="M1", question="Interested?", note="New") if mode == "write" else prospect()
    model.generate.return_value = [draft]
    row, = results(mode=mode, seller="Delta", offering="bookkeeping")
    model.review.assert_called_once()
    case, = model.review.call_args.args[1]
    assert "Delta offers bookkeeping." in case["draft"]
    assert "Corgi" not in case["draft"]
    assert row["review"]["verdict"] == "hold"
    assert row["review"]["reason"] == "Fresh review"
    model.review.side_effect = ValueError("Missing review")
    response = post(mode=mode, seller="Delta", offering="bookkeeping")
    assert response.status_code == 502
    assert "rows" not in response.json()


def test_combined_amount_cannot_queue(model):
    draft = prospect()
    draft["excerpt"] = "Aster announced $5 million across seed and Series A rounds."
    model.generate.return_value = [draft]
    model.review.side_effect = None
    model.review.return_value = {"M1": dict(verdict="queue", reason="Model missed total")}
    row, = results(mode="web")
    assert row["stage"] == "Combined"
    assert "Combined" in row["block"]
    assert "$5 million" not in row["opener"]
    assert row["review"]["verdict"] == "hold"


def test_supplied_quotes_are_not_independent_retrieval(model):
    draft = prospect()
    captured = dict(draft, us=True, raw=["Unrelated source text"])
    imported, = prepare(dict(order_id="synthetic", results=[captured]))
    assert "could not be matched" in imported["block"]
    model.generate.return_value = [draft.copy()]
    row, = results(mode="web")
    prompt, cases = model.review.call_args.args
    assert "No independent URL verification" in prompt
    assert cases[0]["source"]["context"] == draft["excerpt"] + " " + draft["hq"]
    assert row["web"] and "order" not in row
    assert not row.get("micro"), "Web quotes must not claim Micro provenance"
