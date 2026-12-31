#!/usr/bin/env python3
"""send_file.py: sends one file through the REST API of Send, encrypted on this machine.

  python3 send_file.py send report.pdf          all of it: encrypt, send, make the pictures

  python3 send_file.py encrypt report.pdf       only encrypt, and then you send it with curl
  python3 send_file.py picture report.pdf ID    make the pictures for what curl sent
  python3 send_file.py open report.pdf          get the file back and decrypt it, to check
  python3 send_file.py delete report.pdf        take it back

Who can open it, after send or picture:
  (nothing)             two pictures, report.pdf.png and report.pdf.key.png. Whoever has both. Send them by two different ways
  --for THEIR-KEY       one picture that only their key opens. THEIR-KEY is a file with their public key as text, "to.…"
  --anybody             one picture, and whoever has it can open the file. Only when you mean it

It needs: pip install cryptography segno
It asks for your access key, and does not show it. With nobody there to answer, it takes it from SEND_ACCESS_KEY.
Do not type it in a command, because the history of your shell keeps that.

SEND_ACCESS_KEY  your access key. Only send and delete need it. It goes in a header, and never in an address
SEND_HOST        another server than https://send.sgraph.ai
There are no words any more: when SEND_WORDS is set, this stops before it sends anything.

report.pdf.private.json holds the key of the file. Keep it, or delete it, but never send it."""
import base64, binascii, functools, getpass, hashlib, json, os, re, secrets, struct, sys, time, urllib.error, urllib.request
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

HOST = os.environ.get('SEND_HOST', 'https://send.sgraph.ai')
DAYS = 7
b64 = lambda data: base64.urlsafe_b64encode(data).decode().rstrip('=')
un64 = lambda text: base64.urlsafe_b64decode(text + '=' * (-len(text) % 4))

@functools.cache
def access_key():
    key = os.environ.get('SEND_ACCESS_KEY') or (getpass.getpass('Your access key (it is not shown): ').strip() if sys.stdin.isatty() else '')
    return key or sys.exit('There is no access key. Put it in the environment variable SEND_ACCESS_KEY.')

WORDS_GONE = ('SEND_WORDS is set, and a picture with words is made no more. Nothing was sent. Now there are two pictures that go by two ways '
              '(the default), --for THEIR-KEY for one person, or --anybody for whoever has the picture. Take SEND_WORDS out of the environment.')
LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'                                       # the marks of a pair: no letters that look alike

def way(options):
    """('pair', None), ('person', their public key) or ('anybody', None), from what stands after the file name. Checked before anything is sent."""
    if not options: return 'pair', None
    if options == ['--anybody']: return 'anybody', None
    if len(options) != 2 or options[0] != '--for': sys.exit(__doc__)
    try:
        with open(options[1]) as f: text = re.sub(r'^https://send\.sgit\.ai/send/#', '', f.read().strip())
        if not re.fullmatch(r'to\.[\w-]+', text): raise ValueError
        data = un64(text[3:])
        if binascii.crc_hqx(data, 0xffff): raise ValueError
        key = serialization.load_der_public_key(data[:-2])
        if not isinstance(key, rsa.RSAPublicKey) or key.key_size != 4096: raise ValueError
    except (OSError, ValueError, TypeError, binascii.Error): sys.exit(f'{options[1]} is not a public key as our pages give it: one line, "to." and letters. Nothing was sent.')
    return 'person', key

def seal(inside, template, to=None):
    """A sealed secret as our pages make it: the open kind, or for one person when to is their key. The end date is none: the file has its own."""
    name, iv, key = template.encode(), os.urandom(12), os.urandom(32)
    if to is None: label, opener, guarded = b'\x11\0\0\0\0', key, b'\x11\0\0\0\0'
    else:
        der = to.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        label = b'\x13\0\0\0\0'
        opener = hashlib.sha256(der).digest()[:8] + to.encrypt(key, padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None))
        guarded = label + opener                                                  # for one person, whose key it is is protected too
    sealed = label + opener + iv + AESGCM(key).encrypt(iv, bytes([len(name)]) + name + inside, guarded)
    return sealed + struct.pack('>H', binascii.crc_hqx(sealed, 0xffff))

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

def picture(name, transfer_id, *options):
    """QR codes that open the file at send.sgit.ai/open/. They hold where the file is and its key, and no web address."""
    import segno
    how, to = way(list(options))
    with open(name + '.private.json') as f: private = json.load(f)
    keep(name, {**private, 'transfer_id': transfer_id})
    inside, qr = f'1\n{transfer_id}\n{private["key"]}'.encode(), lambda data, at: segno.make('s.' + b64(data), error='m', micro=False).save(at, scale=8, border=4)
    try: os.remove(name + '.key.png')                                              # one from before would go with the wrong file
    except FileNotFoundError: pass
    if how == 'pair':                                                              # the key of the open kind goes into a picture of its own (pair.mjs on our pages)
        mark = ''.join(secrets.choice(LETTERS) for _ in range(4)); sealed = seal(inside, 'file-' + mark)
        qr(b'part.' + mark.encode() + b'file.' + sealed[:5] + sealed[37:], name + '.png'); qr(b'key.' + mark.encode() + sealed[5:37], name + '.key.png')
        return print(f'{name}.png and {name}.key.png open it at https://send.sgit.ai/open/, together. Send them by two different ways, never in the same chat. Pair {mark}.')
    sealed = seal(inside, 'file', to); qr(b'file.' + sealed, name + '.png')
    print(f'{name}.png opens it at https://send.sgit.ai/open/, ' + (f'only with the key sha256:{sealed[5:13].hex()}' if to else 'for whoever has it'))

def send(name, *options):
    way(list(options)), access_key()                                               # checked and asked first, before anything is made
    encrypt(name)
    with open(name + '.create.json', 'rb') as f: made = json.loads(call('POST', '/api/transfers/create', f.read()))
    with open(name + '.encrypted', 'rb') as f: call('POST', f'/api/transfers/upload/{made["transfer_id"]}', f.read(), 'application/octet-stream')
    call('POST', f'/api/transfers/complete/{made["transfer_id"]}')
    picture(name, made['transfer_id'], *options)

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
    if 'SEND_WORDS' in os.environ: sys.exit(WORDS_GONE)                            # before anything: a script that sets it would make pictures that need no words, unseen
    do = {'send': send, 'encrypt': encrypt, 'picture': picture, 'open': open_again, 'delete': delete}.get(sys.argv[1] if len(sys.argv) > 1 else '')
    fixed = 4 if do is picture else 3
    if not do or len(sys.argv) < fixed or len(sys.argv) > fixed and do not in (send, picture): sys.exit(__doc__)
    do(*sys.argv[2:])
