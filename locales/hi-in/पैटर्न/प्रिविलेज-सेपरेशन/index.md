---
title: प्रिविलेज सेपरेशन
slug: प्रिविलेज-सेपरेशन
category: security
kind: pattern
summary: एक program को एक छोटे विशेषाधिकार प्राप्त हिस्से में विभाजित करें जो केवल विशेषाधिकार चाहने वाले operations करता है और एक बड़े अविशेषाधिकार प्राप्त हिस्से में जो अविश्वसनीय इनपुट संभालता है, एक संकीर्ण, सत्यापित interface से जुड़े हुए।
aliases:
  - विशेषाधिकार विभाजन
  - प्रिविलेज सेपरेशन
  - प्रिवसेप
  - विशेषाधिकार प्राप्त मॉनिटर
  - प्रक्रिया पृथक्करण
  - Privilege Separation
  - Privsep
  - Privileged Monitor
  - Process Separation
tags:
  - least-privilege
  - process-isolation
  - attack-surface
  - containment
related:
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - विशेषाधिकार-का-पृथक्करण
  - सैंडबॉक्स
  - पूर्ण-मध्यस्थता
  - तंत्र-की-मितव्ययिता
  - डिफ़ेंस-इन-डेप्थ
  - कैपेबिलिटी-आधारित-सुरक्षा
  - सीक्रेट-मैनेजमेंट
---
# प्रिविलेज सेपरेशन

## सारांश

Privilege separation एक program को अलग अधिकारों वाली कम से कम दो प्रक्रियाओं में विभाजित करता है। एक छोटी, सावधानी से लिखी विशेषाधिकार प्राप्त प्रक्रिया (monitor) keys, root अधिकार, या संवेदनशील डेटा रखती है। एक बड़ी अविशेषाधिकार प्राप्त प्रक्रिया (worker) बाहरी दुनिया से बात करती है और अविश्वसनीय इनपुट parse करती है। worker एक संकीर्ण interface के ज़रिए monitor से विशेषाधिकार प्राप्त operations माँगता है, और monitor हर अनुरोध जाँचता है। अगर एक हमलावर worker का शोषण करता है, तो उन्हें एक ऐसी प्रक्रिया मिलती है जो अपने आप लगभग कुछ नहीं कर सकती।

## अन्य नाम

प्रिवसेप (privsep, OpenSSH शब्द), विशेषाधिकार प्राप्त मॉनिटर (privileged monitor), प्रक्रिया पृथक्करण (process separation)।

## उद्देश्य

विशेषाधिकार के साथ चलने वाले कोड की मात्रा को न्यूनतम तक घटाएँ, ताकि एक program के बड़े, जटिल, इनपुट-संभालने वाले थोक से समझौता किया जा सके बिना हमलावर को program के विशेषाधिकार दिए।

## समस्या

एक online store पर एक refunds सर्विस पर विचार करें। यह support उपकरण से refund अनुरोध और एक भुगतान provider से webhooks प्राप्त करती है, उन्हें parse करती है, और फिर बैंक को हस्ताक्षरित refund निर्देश भेजती है। signing key सर्विस द्वारा पठनीय एक file में रहती है, और सर्विस port 443 पर सुनती है।

सर्विस का सारा कोड अधिकारों के एक समूह के साथ एक प्रक्रिया के रूप में चलता है। इसमें HTTP parser, JSON parser, attachments के लिए एक multipart library, एक webhook हस्ताक्षर सत्यापक, और कुछ दर्जन सकर्मक निर्भरताएँ शामिल हैं। उस stack में कहीं भी कोई भी memory-सुरक्षा bug, prototype pollution, deserialization दोष, या दुर्भावनापूर्ण निर्भरता signing key तक पूरी पहुँच के साथ चलती है। एक parser bug, और एक हमलावर अपने खाते में मनमाने refunds हस्ताक्षरित कर सकता है।

हर पंक्ति का audit करना निराशाजनक है; अकेला निर्भरता वृक्ष सैकड़ों हज़ार पंक्तियाँ है। फिर भी पूरी सर्विस में केवल दो operations को वास्तव में विशेषाधिकार चाहिए: एक refund हस्ताक्षरित करने के लिए key पढ़ना, और network port bind करना। समस्या यह है कि वे दो operations बाक़ी सब के साथ एक address space साझा करते हैं।

## संदर्भ और प्रभावी कारक

- **विशेषाधिकार हमलावरों को आकर्षित करता है।** एक key रखने वाली या root के रूप में चलने वाली प्रक्रिया वही है जिसका शोषण करना सार्थक है।
- **इनपुट संभालना वह जगह है जहाँ bugs रहते हैं।** parsers, protocol state machines, और third-party libraries बड़ी, जटिल, और उजागर हैं।
- **विशेषाधिकार प्राप्त operations कम और सरल हैं।** इसे हस्ताक्षरित करें, वह file खोलें, वह port bind करें, उस उपयोगकर्ता पर स्विच करें। उन्हें अनुरोधों के एक छोटे समूह के रूप में वर्णित करना आसान है।
- **विभाजन की कुछ लागत है।** दो प्रक्रियाओं का मतलब है [inter-process communication](https://en.wikipedia.org/wiki/Inter-process_communication) (IPC), serialization, अधिक विफलता मोड, और deploy और परखने के लिए अधिक कोड।
- **एक भोला विभाजन समस्या को स्थानांतरित करता है।** अगर monitor वह सब करता है जो worker माँगता है, तो हमलावर बस उससे माँगता है; एक [confused deputy](https://en.wikipedia.org/wiki/Confused_deputy_problem) एक साझा प्रक्रिया से बेहतर नहीं है।
- **विशेषाधिकार ज़रूरतें समय के साथ बदलती हैं।** एक server को शुरू होने के लिए root, login के बाद एक उपयोगकर्ता की पहचान, और एक अनुरोध parse करते समय कुछ भी नहीं चाहिए हो सकता है।

## समाधान

उन operations की पहचान करें जिन्हें विशेषाधिकार चाहिए। उन्हें एक छोटी monitor प्रक्रिया में ले जाएँ जो विशेषाधिकार रखती है और कुछ और नहीं करती। बाक़ी सब कुछ एक worker प्रक्रिया में चलाएँ जिसने हर वह अधिकार छोड़ दिया है जो वह छोड़ सकती है: एक अलग, अविशेषाधिकार प्राप्त user ID, एक `chroot` या ख़ाली file system दृश्य, keys तक कोई पहुँच नहीं, और आदर्श रूप से एक [सैंडबॉक्स](../सैंडबॉक्स/)। दोनों को एक संकीर्ण IPC protocol से जोड़ें जिसमें हर संदेश typed parameters के साथ एक operation का नाम देता है।

monitor हर अनुरोध को संभावित रूप से शत्रुतापूर्ण मानता है, क्योंकि worker पहले से समझौता किया हुआ हो सकता है। यह arguments सत्यापित करता है, अपनी policy (सीमाएँ, दरें, state) लागू करता है, और protocol के बाहर कुछ भी अस्वीकार करता है। यह worker की ओर से कभी एक command नहीं चलाता या एक expression का मूल्यांकन नहीं करता।

Provos, Friedl, और Honeyman, जिन्होंने इसे OpenSSH पर लागू किया, monitor का वर्णन एक finite-state machine के रूप में करते हैं जो केवल वर्तमान चरण में वैध अनुरोधों की अनुमति देती है। प्रमाणीकरण से पहले, worker monitor से एक password या एक public key हस्ताक्षर जाँचने को कह सकता है; सफल प्रमाणीकरण के बाद, monitor प्रमाणित उपयोगकर्ता की पहचान के साथ और कुछ अधिक नहीं एक नया worker बनाता है।

प्रतिभागी हैं:

- **Monitor**: विशेषाधिकार प्राप्त प्रक्रिया। डिज़ाइन से छोटी, audited, और उबाऊ।
- **Worker**: अविशेषाधिकार प्राप्त प्रक्रिया। network इनपुट और सारी parsing संभालती है।
- **IPC चैनल**: typed अनुरोध और प्रतिक्रियाएँ ले जाने वाला एक pipe, socket जोड़ा, या संदेश चैनल।
- **अनुरोध policy**: monitor की अनुमत operations की सूची, हर एक के लिए सत्यापन और सीमाओं के साथ।

इस पैटर्न को [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/) से भ्रमित न करें, Saltzer और Schroeder का डिज़ाइन सिद्धांत जो कहता है कि एक संवेदनशील क्रिया को दो स्वतंत्र शर्तें चाहिए, जैसे दो keys या दो अनुमोदन। Privilege separation, यहाँ उपयोग किए अर्थ में, एक program को विभाजित करने के बारे में है ताकि इसका अधिकांश भाग विशेषाधिकार के बिना चले। यह [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) का एक संरचनात्मक अनुप्रयोग है। एक [सैंडबॉक्स](../सैंडबॉक्स/) के विपरीत, जो उस कोड को सीमित करता है जिसे आप शत्रुतापूर्ण मानते हैं, privilege separation आपके अपने program को विभाजित करता है, और इसका worker अक्सर एक अतिरिक्त परत के रूप में sandboxed होता है।

## संरचना

```mermaid
flowchart LR
    Net((Internet)) -- untrusted requests --> W
    subgraph Worker[Worker: uid refunds-worker, no key, no secrets]
        W[HTTP and JSON parsing, business validation]
    end
    subgraph Monitor[Monitor: holds signing key, no network listener]
        M[Request policy and signer]
    end
    W -->|"sign-refund: orderId, amountCents"| M
    M -- signature or refusal --> W
    M -. bound socket handed over at start-up .-> W
    W -- signed instruction --> Bank((Bank API))
```

start-up पर, monitor signing key पढ़ता है और port 443 bind करता है, फिर एक अविशेषाधिकार प्राप्त उपयोगकर्ता के तहत worker शुरू करता है और उसे पहले से bound सुनने वाला socket पास करता है। तब से, केवल worker network को छूता है। जब इसे एक refund हस्ताक्षरित करवाना होता है, तो यह एक छोटा, typed अनुरोध भेजता है; monitor राशि को अपनी सीमाओं के विरुद्ध जाँचता है और एक payload हस्ताक्षरित करता है जिसे वह स्वयं बनाता है। एक पूरी तरह समझौता किया worker भी केवल वे हस्ताक्षर पा सकता है जिनकी monitor की policy अनुमति देती है।

## उदाहरण

उदाहरण एक POSIX सिस्टम पर Node.js child processes उपयोग करता है। monitor root के रूप में (या आवश्यक file अनुमतियों के साथ) शुरू होता है, एक Ed25519 key लोड करता है, port bind करता है, और एक अलग user और group ID के साथ worker को fork करता है।

```typescript
// monitor.ts: the privileged side. Keep this file small.
import { fork } from "node:child_process";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";

export type MonitorRequest = { id: string; op: "sign-refund"; orderId: string; amountCents: number };
export type MonitorResponse =
  | { id: string; ok: true; payload: string; signature: string }
  | { id: string; ok: false; error: string };

const WORKER_UID = 2001;  // refunds-worker
const WORKER_GID = 2001;
const MAX_REFUND_CENTS = 50_000;
const DAILY_BUDGET_CENTS = 2_000_000;

const key: KeyObject = createPrivateKey(readFileSync("/etc/refunds/signing-key.pem")); // root-only file
let spentToday = 0;
let budgetDay = new Date().toISOString().slice(0, 10);
const signedOrders = new Set<string>();

function handle(req: MonitorRequest): MonitorResponse {
  if (req.op !== "sign-refund") return { id: req.id, ok: false, error: "unknown operation" };
  if (typeof req.orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(req.orderId)) {
    return { id: req.id, ok: false, error: "bad order id" };
  }
  if (!Number.isInteger(req.amountCents) || req.amountCents < 1 || req.amountCents > MAX_REFUND_CENTS) {
    return { id: req.id, ok: false, error: "amount outside limits" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== budgetDay) { budgetDay = today; spentToday = 0; signedOrders.clear(); }
  if (signedOrders.has(req.orderId)) return { id: req.id, ok: false, error: "already refunded today" };
  if (spentToday + req.amountCents > DAILY_BUDGET_CENTS) return { id: req.id, ok: false, error: "daily budget exhausted" };

  // The monitor builds the payload itself; the worker never supplies bytes to sign.
  const payload = JSON.stringify({ type: "refund", orderId: req.orderId, amountCents: req.amountCents, currency: "USD", issuedAt: new Date().toISOString() });
  spentToday += req.amountCents;
  signedOrders.add(req.orderId);
  return { id: req.id, ok: true, payload, signature: sign(null, Buffer.from(payload), key).toString("base64") };
}

const listener = createServer().listen(443, () => {
  const worker = fork(new URL("./worker.js", import.meta.url), [], {
    uid: WORKER_UID,
    gid: WORKER_GID,
    env: { NODE_ENV: "production", BANK_API_URL: "https://bank.example/refunds" }, // no secrets
    serialization: "json",
  });
  worker.send({ type: "listen" }, listener); // hand over the bound socket
  worker.on("message", (msg) => worker.send(handle(msg as MonitorRequest)));
  worker.on("exit", (code) => {
    console.error(`worker exited with ${code}; shutting down`);
    process.exit(1); // let the supervisor restart both, with fresh state
  });
});
```

worker सारे जटिल कोड का स्वामी है। यह कभी key नहीं देखता, और यह केवल एक typed फ़ंक्शन के ज़रिए विशेषाधिकार प्राप्त कार्यक्षमता तक पहुँचता है:

```typescript
// worker.ts: the unprivileged side. Parsers, frameworks, and dependencies live here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:net";
import type { MonitorRequest, MonitorResponse } from "./monitor.js";

const pending = new Map<string, (res: MonitorResponse) => void>();

process.on("message", (message: unknown, handle: unknown) => {
  const msg = message as MonitorResponse | { type: "listen" };
  if ("type" in msg && msg.type === "listen" && handle) {
    createServer(onRequest).listen(handle as Server);
    return;
  }
  const res = msg as MonitorResponse;
  pending.get(res.id)?.(res);
  pending.delete(res.id);
});

function requestRefundSignature(orderId: string, amountCents: number): Promise<{ payload: string; signature: string }> {
  const req: MonitorRequest = { id: randomUUID(), op: "sign-refund", orderId, amountCents };
  return new Promise((resolve, reject) => {
    pending.set(req.id, (res) => (res.ok ? resolve(res) : reject(new Error(res.error))));
    process.send!(req);
  });
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const body = await readJson(req, 8_192);         // untrusted parsing happens here, unprivileged
    const { orderId, amountCents } = body as { orderId: string; amountCents: number };
    const signed = await requestRefundSignature(orderId, amountCents);
    const bank = await fetch(process.env.BANK_API_URL!, {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signed.signature },
      body: signed.payload,
    });
    res.writeHead(bank.ok ? 202 : 502).end();
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("body too large");
  }
  return JSON.parse(raw);
}
```

मान लीजिए worker में multipart library में एक remote code execution bug है। हमलावर अब `refunds-worker` के रूप में कोड चलाता है। वे key file नहीं पढ़ सकते। वे monitor से मनमाने bytes हस्ताक्षरित करने को नहीं कह सकते, क्योंकि monitor payload बनाता है। वे अधिक से अधिक monitor की प्रति-refund सीमा और दैनिक बजट के भीतर refunds माँग सकते हैं, जो ठीक वही संख्याएँ भी हैं जिन पर आपकी alerting नज़र रखती है। वह एक बुरा दिन है, एक आपदा नहीं।

एक production संस्करण worker में कॉलरों को भी प्रमाणित करेगा, monitor या एक downstream सर्विस में जाँचेगा कि ऑर्डर मौजूद है और भुगतान हुआ, worker को seccomp या एक container profile से sandbox करेगा, और हर monitor निर्णय को एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) में log करेगा।

## कब उपयोग करें

- एक network-सामने वाले program को कुछ सुपरिभाषित operations के लिए एक विशेषाधिकार (root, एक private key, write अधिकारों वाला एक डेटाबेस credential) चाहिए।
- program बड़े या third-party कोड के साथ जटिल, हमलावर-नियंत्रित इनपुट parse करता है।
- आप विशेषाधिकार प्राप्त operations को typed अनुरोधों की एक छोटी सूची के रूप में वर्णित कर सकते हैं जिन्हें monitor अपनी शर्तों पर सत्यापित कर सके।
- एक session के अलग चरणों को अलग अधिकार चाहिए, जैसे प्रमाणीकरण से पहले और बाद।
- आपके ख़तरा मॉडल में समझौता की गई निर्भरताएँ शामिल हैं, और आप चाहते हैं कि वे secrets तक पहुँच के बिना चलें।

## कब उपयोग न करें

- program को कोई विशेषाधिकार नहीं चाहिए; बस इसे [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) के तहत एक अविशेषाधिकार प्राप्त उपयोगकर्ता के रूप में चलाएँ।
- विशेषाधिकार प्राप्त operations व्यापक और खुले-अंत वाले हैं (“यह query चलाओ”, “यह path पढ़ो”)। एक monitor जो उन्हें आगे भेजता है एक confused deputy है; पहले operations को फिर से डिज़ाइन करें।
- पूरा program audit करने के लिए पर्याप्त छोटा और सरल है, और अतिरिक्त प्रक्रिया जितनी जटिलता हटाएगी उससे अधिक जोड़ेगी।
- विशेषाधिकार start-up के बाद पूरी तरह छोड़ा जा सकता है। एक port bind करना और फिर एक अविशेषाधिकार प्राप्त उपयोगकर्ता पर `setuid` बुलाना, या सर्विस manager से sockets प्राप्त करना, शायद वह सब है जो आपको चाहिए।
- आप विशेषाधिकार प्राप्त operation को एक अलग सर्विस में ले जा सकते हैं, जैसे एक key management सर्विस जो अनुरोध पर हस्ताक्षर करती है। वह machines के पार privilege separation है, और अक्सर cloud deployments के लिए बेहतर फिट।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बड़े, उजागर हिस्से में एक bug विशेषाधिकार नहीं देता | संभालने के लिए अधिक प्रक्रियाएँ, IPC कोड, और विफलता मोड |
| विशेषाधिकार प्राप्त कोड सावधानी से समीक्षा करने के लिए पर्याप्त छोटा है | एक संकीर्ण, सुरक्षित अनुरोध protocol डिज़ाइन करने में वास्तविक सोच लगती है |
| monitor में policies समझौते के बाद भी क्षति सीमित करती हैं | IPC हर विशेषाधिकार प्राप्त operation में latency जोड़ता है |
| worker के लिए sandboxing, chroot, और seccomp के साथ अच्छी तरह काम करता है | platform-विशिष्ट: user IDs, file descriptor passing, और process APIs भिन्न होते हैं |
| सुरक्षा सीमा को स्पष्ट और परखने योग्य बनाता है | एक लापरवाह monitor जो अपने worker पर भरोसा करता है सुरक्षा का झूठा भाव देता है |

केंद्रीय तनाव interface की संकीर्णता और program की सुविधा के बीच है। “इन bytes को हस्ताक्षरित करो” देने वाला एक monitor उपयोग में आसान और लगभग बेकार है; “आज refund न हुए एक ऑर्डर के लिए अधिकतम $500 का एक refund हस्ताक्षरित करो” देने वाला एक सुरक्षित है और monitor से domain समझने की माँग करता है। उस सबसे संकीर्ण interface का लक्ष्य रखें जिसके साथ worker जी सके, क्षति सीमित करने वाले निर्णयों को monitor में धकेलें, और monitor को इतना छोटा रखें कि एक व्यक्ति इसे पूरा पढ़ सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **monitor को छोटा रखें।** कोई frameworks नहीं, न्यूनतम निर्भरताएँ, जटिल स्वरूपों की कोई parsing नहीं। इसका आकार इसका सुरक्षा तर्क है, [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/) के अनुरूप।
- **monitor को वह बनाने दें जो वह हस्ताक्षरित या execute करता है।** संरचित parameters स्वीकार करें, कभी हस्ताक्षर करने के लिए अपारदर्शी blobs या चलाने के लिए commands नहीं।
- **हर अनुरोध सत्यापित करें**, हर कॉल पर, जैसा [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/) माँगता है; worker झूठ बोल रहा हो सकता है।
- **worker में विशेषाधिकार अपरिवर्तनीय रूप से छोड़ें।** उपयोगकर्ता से पहले group सेट करें, सत्यापित करें कि स्विच सफल हुआ, और सुनिश्चित करें कि worker विशेषाधिकार फिर से प्राप्त न कर सके (कोई saved set-user-ID नहीं, secrets के लिए कोई विरासत में मिले file descriptors नहीं)। fork समय पर `uid` और `gid` पास करना कभी worker कोड को root के रूप में चलाने से बचाता है।
- **worker को और सीमित करें।** एक ख़ाली, केवल-पढ़ने root (OpenSSH `/var/empty` उपयोग करता है), एक seccomp filter, और कोई environment secrets नहीं worker को एक [सैंडबॉक्स](../सैंडबॉक्स/) में बदल देते हैं।
- **बंद विफल हों।** अगर worker मरता है या दुर्व्यवहार करता है, तो उसकी state पर भरोसा करने के बजाय साफ़ तरीक़े से फिर से शुरू करें। अगर monitor अनिश्चित है, तो अस्वीकार करें।
- **सीमा परखें।** ऐसे tests लिखें जो विकृत, क्रम से बाहर, और policy से बाहर अनुरोध सीधे monitor को भेजें, जैसा एक समझौता किया worker करेगा।

## ज्ञात उपयोग

- ओपनएसएसएच ने 2002 से privilege separation उपयोग किया है: एक अविशेषाधिकार प्राप्त, chrooted child प्रमाणीकरण से पहले network protocol संभालता है, और एक विशेषाधिकार प्राप्त monitor प्रमाणीकरण जाँचें करता है।
- पोस्टफ़िक्स अलग विशेषाधिकारों वाली कई छोटी प्रक्रियाओं से बना है, एक master प्रक्रिया द्वारा समन्वित; अधिकांश कभी root के रूप में नहीं चलतीं।
- क्यूमेल अपने घटकों को अलग user IDs के तहत प्रक्रियाओं में अलग करता है, एक डिज़ाइन जिसकी Daniel J. Bernstein ने qmail की सुरक्षा पर अपने 2007 के paper में समीक्षा की।
- क्रोमियम की browser प्रक्रिया विशेषाधिकार रखती है और अनुरोधों की मध्यस्थता करती है, जबकि वेब सामग्री parse करने वाली renderer प्रक्रियाएँ बहुत कम अधिकारों के साथ चलती हैं।
- ओपनबीएसडी कई base system daemons में privilege separation लागू करता है, अक्सर `pledge` और `unveil` के साथ जोड़कर।

## संबंधित पैटर्न

- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): सिद्धांत; privilege separation इसे एक program के भीतर लागू करने का एक संरचनात्मक तरीक़ा है।
- [विशेषाधिकार का पृथक्करण](../विशेषाधिकार-का-पृथक्करण/): समान नाम वाला एक अलग विचार, एक संवेदनशील क्रिया के लिए दो स्वतंत्र शर्तें माँगता है।
- [सैंडबॉक्स](../सैंडबॉक्स/): कोड को स्पष्ट सीमाओं वाले एक बक्से में सीमित करता है; अक्सर worker पर लागू।
- [पूर्ण मध्यस्थता](../पूर्ण-मध्यस्थता/): monitor हर अनुरोध, हर बार जाँचता है।
- [तंत्र की मितव्ययिता](../तंत्र-की-मितव्ययिता/): वह कारण कि monitor को छोटा और सरल रहना चाहिए।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): privilege separation एक परत है, sandboxing और निगरानी के साथ।
- [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/): worker को एक bound socket पास करना एक capability सौंपना है, ठीक एक प्राधिकार देते हुए।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): keys को worker के environment से पूरी तरह बाहर रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Niels Provos, Markus Friedl, और Peter Honeyman, “Preventing Privilege Escalation”, Proceedings of the 12th USENIX Security Symposium, 2003। <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Niels Provos, “Privilege Separated OpenSSH”। <http://www.citi.umich.edu/u/provos/ssh/privsep.html>
- Jerome H. Saltzer और Michael D. Schroeder, “The Protection of Information in Computer Systems”, Proceedings of the IEEE, खंड 63, अंक 9, 1975। <https://doi.org/10.1109/PROC.1975.9939>
- Daniel J. Bernstein, “Some thoughts on security after ten years of qmail 1.0”, 2007। <https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Postfix दस्तावेज़ीकरण, “Postfix Architecture Overview”। <https://www.postfix.org/OVERVIEW.html>
- Adam Barth, Collin Jackson, Charles Reis, और Google Chrome Team, “The Security Architecture of the Chromium Browser”, Stanford तकनीकी रिपोर्ट, 2008। <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- Wikipedia, “Privilege separation”। <https://en.wikipedia.org/wiki/Privilege_separation>
- Wikipedia, “Privilege escalation”। <https://en.wikipedia.org/wiki/Privilege_escalation>
