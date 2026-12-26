#!/usr/bin/env python3
"""send_file.py: sends one file through the REST API of Send, encrypted on this machine.

  python3 send_file.py send report.pdf          all of it: encrypt, send, make the picture

  python3 send_file.py encrypt report.pdf       only encrypt, and then you send it with curl
  python3 send_file.py picture report.pdf ID    make the picture for what curl sent
  python3 send_file.py open report.pdf          get the file back and decrypt it, to check
  python3 send_file.py delete report.pdf        take it back

It needs: pip install cryptography segno
It asks for your access key and for a passphrase, and shows neither. With nobody there to answer, it takes them from
these environment variables. Do not type them in a command, because the history of your shell keeps that.

SEND_ACCESS_KEY  your access key. Only send and delete need it. It goes in a header, and never in an address
SEND_WORDS       a passphrase for the picture. Without one, whoever has the picture can open the file
SEND_HOST        another server than https://send.sgraph.ai

report.pdf.private.json holds the key of the file. Keep it, or delete it, but never send it."""
import base64, binascii, functools, getpass, hashlib, json, os, struct, sys, time, unicodedata, urllib.error, urllib.request
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

HOST = os.environ.get('SEND_HOST', 'https://send.sgraph.ai')
DAYS = 7
b64 = lambda data: base64.urlsafe_b64encode(data).decode().rstrip('=')
un64 = lambda text: base64.urlsafe_b64decode(text + '=' * (-len(text) % 4))

@functools.cache
def access_key():
    key = os.environ.get('SEND_ACCESS_KEY') or (getpass.getpass('Your access key (it is not shown): ').strip() if sys.stdin.isatty() else '')
    return key or sys.exit('There is no access key. Put it in the environment variable SEND_ACCESS_KEY.')

@functools.cache
def passphrase():
    """Empty: whoever has the picture can open the file."""
    tidy = lambda words: ' '.join(unicodedata.normalize('NFC', words).split())
    if 'SEND_WORDS' in os.environ or not sys.stdin.isatty(): return tidy(os.environ.get('SEND_WORDS', ''))
    while True:
        words = tidy(getpass.getpass('A passphrase for the picture (it is not shown), or only Enter for none: '))
        if not words or words == tidy(getpass.getpass('The same once more: ')): return words
        print('That was not the same. Try again.')

def call(method, path, body=None, kind='application/json', **headers):
    """One request to the server. What it says when it refuses is in "detail"."""
    if method != 'GET': headers['x-sgraph-access-token'] = access_key()
    request = urllib.request.Request(HOST + path, body, {'content-type': kind, **headers}, method=method)
    try:
        with urllib.request.urlopen(request, timeout=60) as answer: return answer.read()
    except urllib.error.HTTPError as e: sys.exit(f'The server said {e.code}: {e.read(300).decode(errors="replace")}')

def keep(name, private):
    """Only you can read this file. It is always a new one, because an old one would keep the rights that it had."""
    try: os.remove(name + '.private.json')
    except FileNotFoundError: pass
    with os.fdopen(os.open(name + '.private.json', os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as f: json.dump(private, f)

def encrypt(name):
    """The encrypted file, and what the server is told about it: its size and its end, and not its name."""
    with open(name, 'rb') as f: data = f.read()
    about = json.dumps({'filename': os.path.basename(name)}).encode()
    inside = b'SGMETA\0' + struct.pack('>I', len(about)) + about + data            # the name goes inside
    key, iv, secret = os.urandom(32), os.urandom(12), b64(os.urandom(24))
    with open(name + '.encrypted', 'wb') as f: f.write(iv + AESGCM(key).encrypt(iv, inside, None))
    with open(name + '.create.json', 'w') as f:
        json.dump({'file_size_bytes': len(data), 'content_type_hint': 'application/octet-stream', 'max_downloads': 0,
                   'expires_at': int((time.time() + DAYS * 86400) * 1000), 'delete_auth_hash': hashlib.sha256(secret.encode()).hexdigest()}, f)
    keep(name, {'key': b64(key), 'delete_secret': secret})

def picture(name, transfer_id):
    """A QR code that opens the file at send.sgit.ai/open/. It holds where the file is and its key, and no web address."""
    import segno
    with open(name + '.private.json') as f: private = json.load(f)
    keep(name, {**private, 'transfer_id': transfer_id})
    inside = bytes([4]) + b'file' + f'1\n{transfer_id}\n{private["key"]}'.encode()
    words, iv = passphrase(), os.urandom(12)
    if words:
        label, start = b'\x12\0\0\0\0', os.urandom(16)
        key = hashlib.pbkdf2_hmac('sha256', words.encode(), b64(start).encode(), 600000)
    else:
        label, start = b'\x11\0\0\0\0', os.urandom(32)
        key = start
    sealed = label + start + iv + AESGCM(key).encrypt(iv, inside, label)
    sealed += struct.pack('>H', binascii.crc_hqx(sealed, 0xffff))
    segno.make('s.' + b64(b'file.' + sealed), error='m', micro=False).save(name + '.png', scale=8, border=4)
    print(f'{name}.png opens it at https://send.sgit.ai/open/' + (', with your passphrase' if words else ', for whoever has it'))

def send(name):
    access_key(), passphrase()                                                     # asked first, before anything is made
    encrypt(name)
    with open(name + '.create.json', 'rb') as f: made = json.loads(call('POST', '/api/transfers/create', f.read()))
    with open(name + '.encrypted', 'rb') as f: call('POST', f'/api/transfers/upload/{made["transfer_id"]}', f.read(), 'application/octet-stream')
    call('POST', f'/api/transfers/complete/{made["transfer_id"]}')
    picture(name, made['transfer_id'])

def open_again(name):
    with open(name + '.private.json') as f: private = json.load(f)
    data = call('GET', f'/api/transfers/download/{private["transfer_id"]}')
    inside = AESGCM(un64(private['key'])).decrypt(data[:12], data[12:], None)
    start = 11 + struct.unpack('>I', inside[7:11])[0]
    with open(name + '.opened', 'wb') as f: f.write(inside[start:])
    print(f'{name}.opened is what came back')

def delete(name):
    with open(name + '.private.json') as f: private = json.load(f)
    call('DELETE', f'/api/transfers/delete/{private["transfer_id"]}', **{'x-sgraph-transfer-delete-auth': private['delete_secret']})
    print('It is gone from the server')

if __name__ == '__main__':
    do = {'send': send, 'encrypt': encrypt, 'picture': picture, 'open': open_again, 'delete': delete}.get(sys.argv[1] if len(sys.argv) > 1 else '')
    if not do or len(sys.argv) != (4 if do is picture else 3): sys.exit(__doc__)
    do(*sys.argv[2:])
