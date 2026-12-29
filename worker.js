/* Off-main-thread DEM processing worker for Holo Atlas:
   runs the 2-pass radar sea-speckle filter and 3-pass separable box smooth on Int16 DEM arrays
   with zero-copy ArrayBuffer transfer back to the main thread. */
self.onmessage = function(ev) {
  const { id, demBuf, n } = ev.data;
  const dem = new Int16Array(demBuf);
  const len = n * n;
  /* drop isolated DSM speckles at sea (radar noise) */
  for (let it = 0; it < 2; it++) {
    const c = dem.slice();
    for (let i = 1; i < n - 1; i++) {
      const row = i * n;
      for (let j = 1; j < n - 1; j++) {
        const o = row + j;
        if (c[o] <= 4) continue;
        let l = 0;
        for (let di = -1; di <= 1; di++) {
          const r2 = o + di * n;
          for (let dj = -1; dj <= 1; dj++) if (c[r2 + dj] > 4) l++;
        }
        if (l <= 3) dem[o] = 0;
      }
    }
  }
  /* 3-pass separable box blur for smooth height contours (Paper/Cocoa/Wine modes) */
  let a = new Float32Array(len);
  for (let i = 0; i < len; i++) a[i] = dem[i] / 10;
  const r = Math.max(2, Math.round(n / 128));
  const t = new Float32Array(len);
  const o = new Float32Array(len);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < n; y++) {
      const row = y * n;
      for (let x = 0; x < n; x++) {
        let s2 = 0, c2 = 0;
        const x0 = Math.max(0, x - r), x1 = Math.min(n - 1, x + r);
        for (let xx = x0; xx <= x1; xx++) { s2 += a[row + xx]; c2++; }
        t[row + x] = s2 / c2;
      }
    }
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        let s2 = 0, c2 = 0;
        const y0 = Math.max(0, y - r), y1 = Math.min(n - 1, y + r);
        for (let yy = y0; yy <= y1; yy++) { s2 += t[yy * n + x]; c2++; }
        o[y * n + x] = s2 / c2;
      }
    }
    a.set(o);
  }
  self.postMessage({ id, demBuf: dem.buffer, demSBuf: a.buffer }, [dem.buffer, a.buffer]);
};
