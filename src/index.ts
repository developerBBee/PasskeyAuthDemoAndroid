/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import { app } from "./simplewebauthn/index";
import * as admin from "firebase-admin";

// initialize Firebase Admin SDK (Cloud Run will supply credentials automatically via
// the metadata server when running in a Google Cloud project)
admin.initializeApp();

// start the Express application on the port provided by the environment (Cloud Run
// sets PORT=8080 by default)
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// export the app for external tooling/tests
export default app;