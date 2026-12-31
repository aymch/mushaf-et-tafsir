// The direction the phone points to, from the true north. On Android it is asked to the phone (CompassPlugin.java), which also says
// how far it can be trusted; elsewhere to the browser. A compass shows the magnetic north: wmm.js gives the difference at this place.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { follow, fromAngles, pointing, round, trust } from './bearing.js';
import { magnetism } from './wmm.js';

const Compass = registerPlugin('Compass');
let stop = null;
export const compassOn = () => Boolean(stop);
export function stopCompass() { stop?.(); stop = null; }

/** tell(heading, trust) at each frame, until stopCompass; none() if the phone has no compass. */
export function startCompass({ lat, lng }, tell, none) {
  stopCompass();
  const here = magnetism(lat, lng);
  let aim = null, shown = null, upright = false, sure = null, next = null, since = 0, last = 0, frame = 0, live = true;
  const read = (up, back, said) => {
    const now = pointing(up, back, upright), t = performance.now(), says = trust(said, here.strength);
    upright = now.upright; aim = round(now.heading + here.declination);
    if (says !== next) { next = says; since = t; }
    if (t - since > 900 || sure === null) sure = says; // a passing change is not told
  };
  const draw = t => {
    frame = requestAnimationFrame(draw);
    if (aim === null) return;
    shown = shown === null ? aim : follow(shown, aim, Math.min(100, t - last));
    last = t; tell(shown, sure);
  };
  frame = requestAnimationFrame(draw);

  const page = () => {
    // without e.absolute, the angles start from wherever the phone was: they say nothing of the north
    const angles = e => {
      if (typeof e.alpha !== 'number') return;
      const { up, back } = fromAngles(e.alpha, e.beta ?? 0, e.gamma ?? 0, screen.orientation?.angle ?? 0);
      read(up, back, {});
    };
    const any = e => {
      if (typeof e.webkitCompassHeading === 'number') { // iPhone
        const a = e.webkitCompassHeading * Math.PI / 180, up = [Math.sin(a), Math.cos(a)], error = e.webkitCompassAccuracy;
        read(up, up, error < 0 ? { status: 0 } : { error });
      } else if (e.absolute) angles(e);
    };
    addEventListener('deviceorientationabsolute', angles); addEventListener('deviceorientation', any);
    const wait = setTimeout(() => { if (aim === null) none(); }, 3000);
    return () => { clearTimeout(wait); removeEventListener('deviceorientationabsolute', angles); removeEventListener('deviceorientation', any); };
  };
  const phone = () => {
    const heard = Compass.addListener('turn', e => read([e.upE, e.upN], [e.backE, e.backN], {
      status: e.status < 0 ? null : e.status, error: e.error < 0 ? null : e.error, strength: e.strength || null,
    }));
    Compass.start().then(({ found }) => { if (live && !found) none(); }).catch(e => { console.warn(e); if (live) end = page(); });
    return () => { heard.then(h => h.remove()).catch(() => {}); Compass.stop().catch(() => {}); };
  };
  let end = Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('Compass') ? phone() : page();
  stop = () => { live = false; cancelAnimationFrame(frame); end(); };
}
