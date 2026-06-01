const SUS = [
  '/system/bin/su', '/system/xbin/su', '/sbin/su',
  '/system/bin/busybox', '/system/xbin/busybox'
];

function isSus(p) {
  try { return !!p && SUS.some(function(s){ return p.indexOf(s) !== -1; }); }
  catch(e) { return false; }
}

setTimeout(function() {
  var libc = Process.findModuleByName('libc.so');
  if (!libc) { console.log('[!] libc.so introuvable'); return; }

  [['open',0],['openat',1],['access',0],['stat',0]].forEach(function(pair) {
    try {
      var addr = libc.findExportByName(pair[0]);
      if (!addr) return;
      Interceptor.attach(addr, {
        onEnter: function(args) {
          try {
            var p = args[pair[1]].readCString();
            if (isSus(p)) { this.sus = p; }
          } catch(e) {}
        },
        onLeave: function(retval) {
          if (this.sus) {
            console.log('[+] Blocked ' + pair[0] + ' -> ' + this.sus);
            retval.replace(ptr(-1));
            this.sus = null;
          }
        }
      });
      console.log('[+] Hooked ' + pair[0] + ' in libc.so');
    } catch(e) { console.log('[-] ' + pair[0] + ':', e); }
  });
}, 500);