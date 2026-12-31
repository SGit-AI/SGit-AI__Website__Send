/* config.js: the counting config for send.sgit.ai, set before sg-obs.js runs (both deferred, this one first).
 * From SovereignWebsite/Site__Template__Observability sites/send.sgit.ai/site.json (32ae6c1), public on purpose: each lane
 * token can only append to its own box and the key can only seal. Changed here: enabled (the privacy page says what is
 * counted), country on (Dinis, 25 Dec 2026, #179: two letters, worked out in the browser from its time zone), visitor on for 30 days at most and identity off (#408), and the two links to /about/privacy/.
 * event_cap is 40 (31 December 2026, #1108): one send of 15 files makes 19 notes, and at 20 the client drops the next step without a word, as "it failed" or a second send.
 * A page inside a frame (the designs in the pop-up of the home page) counts nothing: enabled is false there.
 * Change what is counted only together with website/pages/about/privacy/index.md. */
window.SG_OBS_CONFIG = {
 "enabled": window.top === window.self,
 "site": "send.sgit.ai",
 "hosts": [
  "send.sgit.ai"
 ],
 "endpoint": "https://dev.send.sgraph.ai",
 "vault_id": "ug9ljyzp",
 "lanes": [
  "89d2ae2ab0bb97a8b4da005c400dfba783137ccc4b14ca08b5d2118b87141fa4",
  "087dd91794fd8adafc720bde60a99685f232211f5a3b5468ade6b989c5168884",
  "4dc820f2ea33226443ba04ca42d5d07af61a7bfccece39f46eb9ae23397ae1da",
  "e8a03a39ceb204c5c5d8cb35009efbbce58c2842f0f2dafd880579330811a8fd",
  "3cc8cc9493791d8fb69f4d7112b5a97a45d377e0a84a497964446650e87827e7",
  "af96e7b9f7cf9fc7f4ed9cb230942e833c5922a098beb99c114b8291bbd2f98a",
  "34ce7d3a862a7b62d1211f416cb882368148f435cf626d33eb2ca9c753c62029",
  "c5c5d9a5bf57707a67b5d2191b282b72846c35e5b0ef67c4505fb972e324ad70"
 ],
 "recipient": {
  "fingerprint": "sha256:05537fb50aa15f4d",
  "encrypt": "-----BEGIN PUBLIC KEY-----\nMIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAypKsgLbw5YCBlLUsisgL\nF3Vrj1+Hw1tEcLzNgKsFsx+kyFueHtLU8H8aLt0VmdKDFOM5COxjQEGrApYJRQVp\nozB2I81M7IMTDdm0aOqx569/L/5PMw3kaoJ99KCrC4Rn7p9MKt4QVysofwNVQuhK\nwseN2vFRZLqDjp5sDcJdFv6O84FBNhfHFmvGc6XId4WvDmfm9G9anM/TKVapkP4i\nzOqQ3S+2RARkFRBQoFc4mhcHrGveZVgP85l3iwt7Q1eQR7rjUCwvXj8V9y91D0i5\n/YnVC50XNJQ2R4MMWzhYfWqIgrqh/32GAysw6ogOeWpAnjXgkcSGK0nsdO/Rhlqv\ntLbc0UIuqZ7kU2CZnTztuhjPeFRUweetLJv2cAYkfyeqfuO/Jv5K+H1z3wOgRv6Z\nTmZ2WVPV43HieDzNWBBlPvYo6U9HlLc3uZPR/DVZ/SzzyY2vFyOhplNK1do+9BZy\npmr3F7cII9cAjblmAcMqwo/cHbG/8y/NNyeRKZFritKb1NNirmZoLdGpWaODcrLT\njB7g/jZXmVqgRPUlyxzECSRxWpxefMyphq4SMSHuu4he1ScpVEh+hCA/YbNjnvTm\nwQgQ+W8lNaSk4rUKpuxX1rEC8sno5XwZil1i5O5BZTj88wH24r8plU0Wl1v8rmyO\nsdfHpnnLw1HdBobg2p43rZkCAwEAAQ==\n-----END PUBLIC KEY-----\n"
 },
 "cap": 4,
 "pause_key": "sg.obs.off",
 "event_cap": 40,
 "country": true,
 "visitor": true,
 "visitor_days": 30,
 "identity": "off",
 "retain": "forever",
 "retain_kept_from": "2026-12-29T00:00Z",
 "about_url": "/about/privacy/",
 "privacy_url": "/about/privacy/"
}
