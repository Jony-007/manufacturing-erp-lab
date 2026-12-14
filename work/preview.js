'use strict';
// Keep the same local origin between runs so browser storage remains available.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const host = '127.0.0.1';
const port = 52327;
const pages = new Map([
  ['/', 'Airframe-ERP.html'],
  ['/Airframe-ERP.html', 'Airframe-ERP.html'],
  ['/level-2', 'Airframe-Level-2.html'],
  ['/Airframe-Level-2.html', 'Airframe-Level-2.html'],
  ['/level-3', 'Airframe-Level-3.html'],
  ['/Airframe-Level-3.html', 'Airframe-Level-3.html']
]);
const server = http.createServer((request,response)=>{
  const file = pages.get(request.url.split('?')[0]);
  if (request.headers.host !== host + ':' + port || !file ||
      !['GET','HEAD'].includes(request.method)) {
    response.writeHead(404);
    response.end();
    return;
  }
  fs.readFile(path.join(__dirname,'..','outputs',file),(error,body)=>{
    if(error) {
      response.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'});
      return response.end('This lab file is currently unavailable.');
    }
    response.writeHead(200,{
      'Content-Type':'text/html; charset=utf-8',
      'Content-Length':body.length,
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY'
    });
    response.end(request.method==='HEAD'?undefined:body);
  });
});
server.listen(port,host,()=>console.log(`Airframe ERP running at http://${host}:${port}/, /level-2 and /level-3`));
