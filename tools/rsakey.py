"""rsakey.py: just enough of RSA keys to name one by its fingerprint, with the standard library only.

The gate (check.py) uses it to accept the private keys of the three test agents and to refuse every other one, and the build
(sitekit.py) to check that the two halves of each agent in website/data/agents.json belong together. It locks nothing and opens nothing.
"""
import base64
import binascii
import hashlib

E = 65537
ALGORITHM = bytes.fromhex('300d06092a864886f70d0101010500')      # rsaEncryption


def b64url(text): return base64.urlsafe_b64decode(text + '=' * (-len(text) % 4))


def tlv(tag, body):
    n = len(body); size = bytes([n]) if n < 128 else bytes([0x80 | (n.bit_length() + 7) // 8]) + n.to_bytes((n.bit_length() + 7) // 8, 'big')
    return bytes([tag]) + size + body


def integers(*numbers): return b''.join(tlv(2, n.to_bytes(n.bit_length() // 8 + 1, 'big')) for n in numbers)


def parts(der):
    """The (tag, body) pairs that stand one after another in some DER."""
    out, at = [], 0
    while at < len(der):
        tag, n = der[at], der[at + 1]; at += 2
        if n & 0x80: k = n & 0x7f; n = int.from_bytes(der[at:at + k], 'big'); at += k
        if at + n > len(der): raise ValueError('cut DER')
        out.append((tag, der[at:at + n])); at += n
    return out


def spki(n, e=E): return tlv(0x30, ALGORITHM + tlv(3, b'\0' + tlv(0x30, integers(n, e))))


def fingerprint(n, e=E): return 'sha256:' + hashlib.sha256(spki(n, e)).hexdigest()[:16]


def primes(short):
    """p and q from the "private." short form of send-keys.js, or ValueError."""
    data = b64url(short.removeprefix('private.'))
    if len(data) != 515 or data[0] != 1 or binascii.crc_hqx(data, 0xffff): raise ValueError('not a whole key')
    return int.from_bytes(data[1:257], 'big'), int.from_bytes(data[257:513], 'big')


def fingerprint_of(text):
    """The fingerprint of one private key, in the short form or as an unlocked PKCS8 PEM block. ValueError for anything else."""
    try:
        if text.startswith('private.'): p, q = primes(text); return fingerprint(p * q)
        der = base64.b64decode(''.join(text.split('-----')[2].split()), validate=True)
        inside = parts(parts(der)[0][1])
        numbers = [int.from_bytes(b, 'big') for t, b in parts(parts(inside[2][1])[0][1])]
        if numbers[1] != numbers[4] * numbers[5]: raise ValueError('not a whole key')
        return fingerprint(numbers[1], numbers[2])
    except (IndexError, ValueError) as e: raise ValueError(str(e)) from None
