// app.cjs
// This is a CommonJS wrapper for Phusion Passenger on Hostinger.
// It uses dynamic import() to load the ES Module 'start-server.js' without triggering ERR_REQUIRE_ESM.
import('./start-server.js')
  .catch((err) => {
    console.error('Error in Passenger startup wrapper:', err);
  });
