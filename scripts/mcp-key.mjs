import { createHash, randomBytes } from "node:crypto";

const key = randomBytes(32).toString("base64url");
console.log(`Tester key (store securely)   ${key}`);
console.log(`Server SHA-256 hash          ${createHash("sha256").update(key).digest("hex")}`);
