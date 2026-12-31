/* feedback/review-steps.js, with its comments: website/assets/feedback/review-steps.js of github.com/SGit-AI/SGit-AI__Website__Send */
export const STEPS = {
 "password/1": {
  "workflow": "Send a password",
  "title": "Find the page, and see what to do",
  "page": "/use-cases/send-a-password/",
  "n": 1,
  "of": 4,
  "id": "send-design",
  "agent": "cl-1.send.design",
  "name": "The Send designer"
 },
 "password/2": {
  "workflow": "Send a password",
  "title": "Type it, and get the picture",
  "page": "/secret/share/",
  "n": 2,
  "of": 4,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 },
 "password/3": {
  "workflow": "Send a password",
  "title": "The other person comes to Open",
  "page": "/open/",
  "n": 3,
  "of": 4,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 },
 "password/4": {
  "workflow": "Send a password",
  "title": "They read it",
  "page": "/secret/",
  "n": 4,
  "of": 4,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 },
 "file/1": {
  "workflow": "Send a file",
  "title": "Choose the file",
  "page": "/send/",
  "n": 1,
  "of": 3,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 },
 "file/2": {
  "workflow": "Send a file",
  "title": "Choose how it goes: a picture, or Google Drive",
  "page": "/send/",
  "n": 2,
  "of": 3,
  "id": "send-drive",
  "agent": "cl-1.send.drive",
  "name": "The Google Drive agent"
 },
 "file/3": {
  "workflow": "Send a file",
  "title": "Give them the picture",
  "page": "/send/",
  "n": 3,
  "of": 3,
  "id": "send-design",
  "agent": "cl-1.send.design",
  "name": "The Send designer"
 },
 "persona/1": {
  "workflow": "Make your persona",
  "title": "Choose where it is kept",
  "page": "/login/?new",
  "n": 1,
  "of": 4,
  "id": "send-drive",
  "agent": "cl-1.send.drive",
  "name": "The Google Drive agent"
 },
 "persona/2": {
  "workflow": "Make your persona",
  "title": "See your user area",
  "page": "/login/",
  "n": 2,
  "of": 4,
  "id": "send-design",
  "agent": "cl-1.send.design",
  "name": "The Send designer"
 },
 "persona/3": {
  "workflow": "Make your persona",
  "title": "Give people your key",
  "page": "/keys/",
  "n": 3,
  "of": 4,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 },
 "persona/4": {
  "workflow": "Make your persona",
  "title": "Add somebody",
  "page": "/contacts/",
  "n": 4,
  "of": 4,
  "id": "send-developer",
  "agent": "cl-1.send.dev",
  "name": "The Send developer"
 }
}
