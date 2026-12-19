// Each destination is an example. A choice never triggers an action outside the kiosk.
const visits = [
  {
    name: 'Meeting', icon: 'people', prompt: 'Who are you meeting?',
    destinations: [
      ['Design team', 'Studio A', 'Follow the blue line past reception. Studio A is the second door on the left.'],
      ['Engineering team', 'Lab lobby', 'Take the lift to level 2 and wait by the blue sofas for your host.'],
      ['Other team', 'Welcome desk', 'Ask the receptionist at the main desk to help you find your host.']
    ]
  },
  {
    name: 'Interview', icon: 'bag', prompt: 'Which interview is scheduled?',
    destinations: [
      ['First interview', 'Room 1', 'Turn right at the welcome desk. Wait in the chairs beside Room 1.'],
      ['Panel interview', 'Room 2', 'Take the lift to level 1. Your waiting area is across from the lift.'],
      ['I’m unsure', 'Welcome desk', 'Show your invitation to the receptionist by the entrance.']
    ]
  },
  {
    name: 'Delivery', icon: 'box', prompt: 'What are you delivering?',
    destinations: [
      ['Letters or parcels', 'Mail desk', 'Turn left at reception. Hand your item to the mail desk attendant.'],
      ['Food order', 'Pickup point', 'Meet the customer by the yellow sign in the entrance lobby.'],
      ['Large items', 'Welcome desk', 'Ask the receptionist to arrange a collection. Keep doorways clear.']
    ]
  }
];

const byId = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const video = document.querySelector('video');
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let visit, destination, speech, camera, idleTimer;
let actions = [];

function reset() {
  visit = destination = undefined;
  byId('read').checked = byId('voice').checked = false;
  dialog.close();
  stopCamera();
  byId('camera-status').textContent = '';
  render();
}

function restartTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(reset, 60000);
}
for (const event of ['pointerdown', 'keydown']) {
  document.addEventListener(event, restartTimer);
}

function back() {
  if (destination) destination = undefined;
  else visit = undefined;
  render();
}

function icon(name) {
  return `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
}

function choice(label, symbol, run) {
  const button = document.createElement('button');
  if (symbol) button.innerHTML = icon(symbol) + label + icon('next');
  else {
    button.className = 'primary';
    button.textContent = label;
  }
  button.onclick = run;
  actions.push({ label, run });
  byId('choices').append(button);
}

function render() {
  stopAudio();
  restartTimer();
  byId('feedback').textContent = '';
  byId('choices').replaceChildren();
  actions = [];
  byId('back').hidden = !visit;
  if (!visit) {
    byId('step').textContent = '01 / 03 · Welcome';
    byId('title').textContent = 'Hello there.';
    byId('prompt').textContent = 'What brings you here today?';
    for (const item of visits) {
      choice(item.name, item.icon, () => { visit = item; render(); });
    }
  } else if (!destination) {
    byId('step').textContent = '02 / 03 · ' + visit.name;
    byId('title').textContent = visit.prompt;
    byId('prompt').textContent = 'Choose one to get directions.';
    for (const route of visit.destinations) {
      choice(route[0], visit.icon, () => { destination = route; render(); });
    }
  } else {
    byId('step').textContent = '03 / 03 · Demo directions';
    byId('title').textContent = destination[1];
    byId('prompt').textContent = destination[2] + ' This is a demo. No host has been notified.';
    choice('Finish', null, reset);
  }
  byId('listen').hidden = !byId('voice').checked;
  byId('title').focus({ preventScroll: true });
  readPrompt();
}

function localVoice() {
  return synth?.getVoices().find(v => v.localService && /^en\b/i.test(v.lang));
}

function updateVoices() {
  byId('read').disabled = !localVoice();
  byId('read-note').textContent = localVoice()
    ? 'Uses a local English voice on your device.'
    : 'No local English voice is available on this device.';
}

function readPrompt() {
  const voice = localVoice();
  if (!byId('read').checked || !voice) return;
  const labels = actions.map((action, i) => `${i + 1}. ${action.label}`);
  const message = new SpeechSynthesisUtterance(
    [byId('title').textContent, byId('prompt').textContent, ...labels].join(' ')
  );
  message.voice = voice;
  message.lang = voice.lang;
  synth.speak(message);
}

function stopAudio() {
  synth?.cancel();
  const current = speech;
  speech = undefined;
  current?.abort();
  byId('listen').querySelector('span').textContent = 'Speak a choice';
}

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
}

byId('listen').onclick = () => {
  const listening = Boolean(speech);
  stopAudio();
  const feedback = byId('feedback');
  feedback.textContent = '';
  if (listening) return;

  const mic = speech = new Recognition();
  mic.lang = 'en-US';
  mic.onresult = event => {
    if (speech !== mic) return;
    restartTimer();
    const words = normalize(event.results[0][0].transcript);
    const match = actions.find(({ label }, i) =>
      [normalize(label), String(i + 1), ['one', 'two', 'three'][i]].includes(words)
    );
    if (match) match.run();
    else if (visit && words === 'back') back();
    else feedback.textContent = 'No match. Try a choice number or tap an option.';
  };
  mic.onerror = () => {
    if (speech === mic) feedback.textContent = 'Could not hear a choice. Please tap an option.';
  };
  mic.onend = () => {
    if (speech !== mic) return;
    speech = undefined;
    byId('listen').querySelector('span').textContent = 'Speak a choice';
    if (feedback.textContent.startsWith('Listening')) feedback.textContent = 'No choice heard. Please try again.';
  };
  try {
    mic.start();
    byId('listen').querySelector('span').textContent = 'Cancel listening';
    feedback.textContent = 'Listening… Say a choice label or number.';
  } catch {
    stopAudio();
    feedback.textContent = 'Microphone unavailable. Please tap an option.';
  }
};

function stopCamera(message = '') {
  if (!camera) return;
  clearTimeout(camera.timeout);
  camera.stream?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  camera = undefined;
  byId('camera').textContent = 'Check for a face';
  byId('camera-status').textContent = message;
}

byId('camera').onclick = async () => {
  if (camera) return stopCamera('Camera stopped.');
  const session = camera = {};
  byId('camera').textContent = 'Stop check';
  byId('camera-status').textContent = 'Waiting for camera access…';
  try {
    const detector = new FaceDetector({ fastMode: true });
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    // Permission may be granted after the visitor closed the dialog.
    if (camera !== session) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    session.stream = stream;
    session.timeout = setTimeout(() => stopCamera('No face detected. Camera stopped.'), 8000);
    byId('camera-status').textContent = 'Checking for a face…';
    video.srcObject = stream;
    await video.play();
    while (camera === session) {
      const faces = await detector.detect(video);
      if (camera !== session) return;
      if (faces.length) return stopCamera('Hello! Face detected. Camera stopped.');
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  } catch {
    if (camera === session) stopCamera('Camera or detection unavailable. You can still use all the buttons.');
  }
};

byId('back').onclick = back;
byId('reset').onclick = reset;
byId('options').onclick = () => {
  stopAudio();
  byId('feedback').textContent = byId('camera-status').textContent = '';
  dialog.showModal();
};
dialog.onclose = () => {
  stopCamera();
  render();
};
if (!Recognition) {
  byId('voice').disabled = true;
  byId('voice-note').textContent = 'Speech recognition is unavailable in this browser.';
}
if (!window.FaceDetector || !navigator.mediaDevices?.getUserMedia) {
  byId('camera').disabled = true;
  byId('camera-note').textContent = 'No face detector is available. Use a supported browser on localhost or HTTPS.';
}
synth?.addEventListener('voiceschanged', updateVoices);
updateVoices();
document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
window.addEventListener('pagehide', reset);
reset();
