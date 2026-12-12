import socket,threading,webbrowser
import uvicorn
from app import app
with socket.socket() as sock:
    try:
        sock.bind(('127.0.0.1',8765))
    except OSError:
        sock.bind(('127.0.0.1',0))
    url=f'http://127.0.0.1:{sock.getsockname()[1]}'
    print(f'ProofReach: {url}   •   Ctrl+C to stop',flush=True)
    threading.Timer(1.2,webbrowser.open,args=(url,)).start()
    uvicorn.Server(uvicorn.Config(app,host='127.0.0.1',port=sock.getsockname()[1])).run(sockets=[sock])
