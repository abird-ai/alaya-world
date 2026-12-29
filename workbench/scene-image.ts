import type {Scene} from './viewer.ts';

// The view can expire independently of the reviewed text and agent request.
export function sceneImage(copy: HTMLButtonElement, scene: Scene, confirmed: () => boolean) {
  if (scene.signal.aborted || typeof createImageBitmap !== 'function') return;
  const lifetime = new AbortController();
  const signal = AbortSignal.any([scene.signal, lifetime.signal]);
  const section = document.createElement('div');
  const help = document.createElement('p');
  help.id = 'sceneHelp';
  help.textContent = 'The scene may show private scenery, lettering and your avatar. Review it here before saving. Copy and agent requests are text only.';
  const status = document.createElement('p');
  status.id = 'sceneStatus';
  status.setAttribute('role', 'status');
  const capture = document.createElement('button'), discard = document.createElement('button');
  capture.id = 'captureScene';
  discard.id = 'discardScene';
  capture.type = discard.type = 'button';
  capture.className = discard.className = 'secondary';
  capture.textContent = 'Capture scene';
  capture.setAttribute('aria-describedby', help.id);
  const image = document.createElement('canvas');
  image.id = 'sceneImage';
  image.setAttribute('role', 'img');
  image.setAttribute('aria-label', 'Captured view of your private Solo scene');
  image.tabIndex = -1;
  const save = document.createElement('a');
  save.id = 'saveScene';
  save.className = 'action secondary';
  save.download = 'scene.jpg';
  save.textContent = 'Save image';
  section.append(help, status);
  copy.after(capture, section);

  let shot: AbortController | undefined, url = '';
  function reset(message = '') {
    shot?.abort();
    shot = undefined;
    if (url) URL.revokeObjectURL(url);
    url = '';
    save.removeAttribute('href');
    image.width = image.height = 0;
    capture.disabled = false;
    capture.textContent = 'Capture scene';
    if (section.contains(document.activeElement)) capture.focus();
    image.remove();
    save.remove();
    discard.remove();
    status.textContent = message;
  }
  const expired = () => reset('View changed. Capture the scene again when ready.');
  document.addEventListener('visibilitychange', () => { if (document.hidden && shot) expired(); }, {signal});
  signal.addEventListener('abort', () => {
    if (document.activeElement === capture || section.contains(document.activeElement)) copy.focus();
    reset();
    capture.remove();
    section.remove();
  }, {once: true});
  discard.addEventListener('click', () => reset(url ? 'Image discarded.' : 'Capture cancelled.'), {signal});
  for (const type of ['click', 'auxclick', 'contextmenu', 'dragstart']) save.addEventListener(type, event => {
    if (!event.isTrusted || !url || save.href !== url || !confirmed()) return event.preventDefault();
    if (!scene.ready()) { event.preventDefault(); expired(); }
  }, {signal});
  capture.addEventListener('click', async event => {
    if (!event.isTrusted || capture.disabled || !confirmed()) return;
    reset('Capturing scene…');
    const task = shot = new AbortController();
    capture.disabled = true;
    discard.textContent = 'Cancel capture';
    section.append(discard);
    discard.focus();
    let bitmap: ImageBitmap | undefined;
    try {
      const blob = await scene.capture(task.signal, expired);
      if (task.signal.aborted || !confirmed()) return;
      if (!blob?.size || blob.type !== 'image/jpeg') throw Error();
      bitmap = await createImageBitmap(blob);
      if (task.signal.aborted || !confirmed()) return;
      if (!scene.ready()) return expired();
      const {width, height} = bitmap;
      if (width < 1 || height < 1 || width > 960 || height > 640) throw Error();
      image.width = width;
      image.height = height;
      const context = image.getContext('2d');
      if (!context) throw Error();
      context.drawImage(bitmap, 0, 0);
      save.href = url = URL.createObjectURL(blob);
      discard.before(image, save);
      discard.textContent = 'Discard image';
      capture.textContent = 'Retake';
      capture.disabled = false;
      status.textContent = 'Review the image before saving.';
      if (document.activeElement === discard) image.focus();
    } catch {
      if (!task.signal.aborted) reset('Could not capture this scene. Close any menus, stand still and try again.');
    } finally { bitmap?.close(); }
  }, {signal});
  return lifetime;
}
