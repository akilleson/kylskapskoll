// ------------------------------------------------------------------
// Streckkodsskanning: använder webbläsarens inbyggda BarcodeDetector
// där den finns (Chrome/Android), annars ZXing som fallback (bl.a. Safari/iOS).
// ------------------------------------------------------------------

let stream = null;
let detectionLoopId = null;
let zxingReader = null;
let usingZXing = false;

function nativeDetectorSupported() {
  return "BarcodeDetector" in window;
}

async function loadZXing() {
  const mod = await import("https://cdn.jsdelivr.net/npm/@zxing/[email protected]/+esm");
  return mod;
}

export async function startScanner(videoEl, onDetected, onError) {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" }
    });
  } catch (err) {
    onError("Kunde inte komma åt kameran. Kontrollera behörigheter i webbläsaren.");
    return;
  }

  videoEl.srcObject = stream;
  await videoEl.play();

  if (nativeDetectorSupported()) {
    usingZXing = false;
    const detector = new window.BarcodeDetector({
      formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"]
    });

    const tick = async () => {
      try {
        const codes = await detector.detect(videoEl);
        if (codes.length > 0) {
          onDetected(codes[0].rawValue);
          return; // stoppa loopen, anroparen bestämmer vad som händer sen
        }
      } catch (e) {
        // videon kanske inte är redo än, fortsätt försöka
      }
      detectionLoopId = requestAnimationFrame(tick);
    };
    detectionLoopId = requestAnimationFrame(tick);
  } else {
    usingZXing = true;
    try {
      const { BrowserMultiFormatReader } = await loadZXing();
      zxingReader = new BrowserMultiFormatReader();
      zxingReader.decodeFromVideoElement(videoEl, (result, err) => {
        if (result) {
          onDetected(result.getText());
        }
      });
    } catch (e) {
      onError("Kunde inte ladda streckkodsläsaren. Kontrollera internetanslutningen.");
    }
  }
}

export function stopScanner() {
  if (detectionLoopId) {
    cancelAnimationFrame(detectionLoopId);
    detectionLoopId = null;
  }
  if (zxingReader) {
    try {
      zxingReader.reset();
    } catch (e) {}
    zxingReader = null;
  }
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
}

export async function lookupProduct(barcode) {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;
    const p = data.product;
    return {
      name: p.product_name_sv || p.product_name || p.generic_name || null,
      imageUrl: p.image_front_small_url || p.image_small_url || null,
      quantity: p.quantity || null
    };
  } catch (e) {
    return null;
  }
}
