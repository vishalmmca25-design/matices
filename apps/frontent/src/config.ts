// change these if your servers use other addresses
// Change these if your servers use other addresses

const isBrowser = typeof window !== "undefined";
const isLocal = isBrowser && window.location.hostname === "localhost";

export const API_URL = isLocal
  ? "http://localhost:3000/api/v1/auth"
  : "/api/v1/auth";

export const WS_URL = isLocal
  ? "ws://localhost:8080"
  : isBrowser
    ? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`
    : "";
