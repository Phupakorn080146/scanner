const localtunnel = require('localtunnel');
const fs = require('fs');

(async () => {
  const tunnel = await localtunnel({ port: 3000 });
  console.log('Tunnel started at:', tunnel.url);
  // Write the URL to a file so other scripts/we can read it
  fs.writeFileSync('tunnel_info.txt', tunnel.url);

  tunnel.on('close', () => {
    console.log('Tunnel closed');
  });
})();
