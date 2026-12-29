# jpeg-js 0.4.4, only its decoder

It reads JPEG pictures for the programs for agents, `send.mjs` and `letters.mjs`. No page of the site loads it.

- From the npm package jpeg-js 0.4.4, `lib/decoder.js` and `LICENSE`, unchanged. Integrity of the package: `sha512-WZzeDOEtTOBK4Mdsar0IqEU5sMr3vSV2RqkAIzUEV2BHnUfKGyswWFPFwK5EeDo93K3FohSHbLAjj0s1Wzd+dg==`
- SHA-256 of `decoder.js`: `a3f175fd6f62d142aad94d3bd90f3a30be4e076baf9b6a6fa31c8e84d9d4aa9f`, checked by `tests/test_send_program.mjs`
- Licence: BSD 3-Clause, and Apache 2.0 for the part from Mozilla, as its file says
- It has one function that can ask for an address in a browser, `load`. Nothing here calls it, and Node has no XMLHttpRequest
