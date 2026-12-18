// TEST MODE: while this is null, "Roll the Tapes" works only between tabs of the
// same browser on the same computer. That is perfect for trying the game out.
//
// To let real phones join, create a free Firebase project and replace "null"
// with the config block Firebase gives you, like this:
//
// window.RTT_FIREBASE = {
//   apiKey: "...",
//   authDomain: "...",
//   databaseURL: "https://YOUR-PROJECT-default-rtdb.firebaseio.com",
//   projectId: "...",
//   appId: "..."
// };
window.RTT_FIREBASE = null;
