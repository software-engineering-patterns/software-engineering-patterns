---
title: ऐप शेल
slug: ऐप-शेल
category: user-interface
kind: pattern
summary: एक web app को एक छोटे, cached shell (layout, navigation, मुख्य scripts और styles) में जो device से तुरंत लोड होता है, और गतिशील सामग्री में जो इसमें fetch की जाती है, बाँटें।
aliases:
  - ऐप शेल
  - ऐप्लिकेशन शेल आर्किटेक्चर
  - ऐप शेल मॉडल
  - App Shell
  - Application Shell Architecture
  - App Shell Model
tags:
  - progressive-web-apps
  - service-worker
  - offline
  - performance
  - frontend
related:
  - स्केलेटन-स्क्रीन
  - सर्वर-साइड-रेंडरिंग
  - प्रोग्रेसिव-एन्हांसमेंट
  - आइलैंड्स-आर्किटेक्चर
  - स्टैटिक-साइट-जनरेशन
  - कैश-असाइड
  - ग्रेसफ़ुल-डिग्रेडेशन
  - माइक्रो-फ़्रंटएंड
---
# ऐप शेल

## सारांश

app shell एक application के user interface frame को बनाने के लिए ज़रूरी न्यूनतम HTML, CSS, और JavaScript है: header, navigation, layout, और वह कोड जो सामग्री fetch और render करता है। एक [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) पहली visit पर shell को cache करता है, इसलिए हर बाद की visit device से तुरंत frame paint करती है, धीमे या अनुपस्थित network पर भी, और केवल सामग्री तार पर यात्रा करती है। यह native apps के काम करने के तरीक़े का web संस्करण है: app एक बार install होता है, और डेटा run time पर fetch होता है।

## अन्य नाम

ऐप्लिकेशन शेल आर्किटेक्चर (Application shell architecture), app shell मॉडल। यह शब्द 2015 में Google में [Progressive Web Apps](https://en.wikipedia.org/wiki/Progressive_web_app) (PWAs) पर Addy Osmani और Matt Gaunt के काम से आता है।

## उद्देश्य

एक web application की बार-बार की visits को network गुणवत्ता से स्वतंत्र, तुरंत और विश्वसनीय रूप से सार्थक संरचना render कराएँ, स्थिर interface frame को बदलती सामग्री से अलग करके और frame को device पर cache करके।

## समस्या

एक field-service कंपनी अपने technicians को उनकी दैनिक job सूची, job विवरण, और parts inventory के लिए एक web app देती है। technicians basements, ग्रामीण sites, और parking garages में काम करते हैं। हर बार जब वे app खोलते हैं, browser HTML, एक 400 KB JavaScript bundle, styles, fonts, और icons का अनुरोध करता है, फिर jobs API बुलाता है। एक मज़बूत connection पर इसमें दो सेकंड लगते हैं। signal की एक bar वाले basement में, इसमें 25 सेकंड की सफ़ेद screen लगती है, या यह browser के “No internet” पृष्ठ के साथ सीधे विफल होता है।

निराशाजनक हिस्सा यह है कि उनमें से लगभग कोई bytes कल से नहीं बदले। header, नीचे का navigation, job card layout, और उन्हें render करने वाली JavaScript visits में समान हैं और केवल टीम के deploy करने पर बदलते हैं। browser का HTTP cache थोड़ी मदद करता है, लेकिन HTML दस्तावेज़ स्वयं अभी भी हर navigation पर network से fetch होता है, इसलिए एक धीमे या अनुपस्थित network का मतलब अभी भी एक ख़ाली screen है। वास्तव में network की ज़रूरत job सूची को है: JSON के कुछ kilobytes।

## संदर्भ और प्रभावी कारक

- **बार-बार की visits हावी हैं।** कई apps (email, chat, dashboards, आंतरिक उपकरण) उन्हीं लोगों द्वारा दिन में कई बार खोले जाते हैं।
- **networks अविश्वसनीय हैं।** mobile connections गिरते, अटकते, और तेज़ से बेकार तक भिन्न होते हैं, कभी-कभी एक ही मिनट में। “Lie-fi” (एक connection जो काम करने का दावा करता है लेकिन मुश्किल से करता है) offline से बदतर है।
- **पहला paint अनुभूति को आकार देता है।** उपयोगकर्ता पहले सेकंड में एक app को आँकते हैं; तुरंत दिखने वाला एक frame सामग्री के लिए धैर्य ख़रीदता है।
- **shell और सामग्री अलग दरों पर बदलते हैं।** frame प्रति deployment बदलता है, सामग्री प्रति मिनट बदलती है।
- **ताज़गी मायने रखती है।** एक cached shell को आपके deploy करने पर अद्यतन होना चाहिए, उपयोगकर्ताओं को हफ़्तों तक एक पुराने संस्करण पर फँसाए बिना।
- **search engines और पहली visits।** shell लोड होने के बाद client-पक्ष JavaScript द्वारा fetch की गई सामग्री पहली visit पर धीमी और server-rendered HTML से index करने में कठिन है।

## समाधान

application को दो हिस्सों में बाँटें और उन्हें अलग तरह से cache करें।

**shell** स्थिर frame है: layout और navigation के साथ एक HTML दस्तावेज़, महत्वपूर्ण CSS, routing और rendering के लिए JavaScript, icons, और fonts। इसमें कोई उपयोगकर्ता-विशिष्ट या समय-संवेदनशील डेटा नहीं। एक service worker install होने पर shell को एक versioned cache नाम के तहत precache करता है, और हर navigation अनुरोध के लिए इसे cache से serve करता है। एक deployment एक नया shell संस्करण उत्पन्न करता है; नया service worker इसे पुराने के साथ install करता है और activate होने पर बदल देता है।

**सामग्री** सब कुछ गतिशील है: API responses, उपयोगकर्ता डेटा, posts में images। shell की JavaScript इसे run time पर प्रति संसाधन चुनी caching रणनीति के साथ fetch करती है: ताज़ा होने वाले डेटा के लिए network-first, थोड़ा पीछे रह सकने वाले डेटा के लिए stale-while-revalidate, hashed images जैसे अपरिवर्तनीय assets के लिए cache-first।

प्रतिभागी हैं:

- **Shell दस्तावेज़ और assets**: न्यूनतम HTML, CSS, और JavaScript, बिना कोई सामग्री पकाए।
- **Service worker**: एक script जिसे browser पृष्ठभूमि में, पृष्ठ और network के बीच चलाता है; यह shell को precache करता है, navigations का इससे उत्तर देता है, और सामग्री caching रणनीतियाँ लागू करता है।
- **Shell cache**: shell assets रखने वाला एक versioned cache।
- **Content loader**: shell में client कोड जो डेटा fetch करता है, इसे सामग्री क्षेत्र में render करता है, और loading और offline states दिखाता है (अक्सर एक [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/))।
- **Update flow**: तर्क जो एक नए shell संस्करण का पता लगाता है और इसे एक सुरक्षित क्षण पर activate करता है।

app shell एक client-पक्ष caching architecture है। इसकी अक्सर [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) से तुलना की जाती है, जहाँ server हर URL के लिए पूर्ण HTML लौटाता है। दोनों को मिलाया जा सकता है: एक server पहले shell और बाद में सामग्री stream कर सकता है, और एक service worker server-rendered shell टुकड़ों को cache कर सकता है।

## संरचना

```mermaid
sequenceDiagram
    participant B as Browser page
    participant SW as Service worker
    participant C as Shell cache
    participant N as Network
    Note over SW,C: First visit: install precaches shell
    SW->>N: fetch shell assets
    N-->>SW: shell.html, app.js, app.css
    SW->>C: store under shell-v42
    Note over B,N: Later visits
    B->>SW: navigate to /jobs/123
    SW->>C: match shell.html
    C-->>SW: cached shell
    SW-->>B: shell (instant paint)
    B->>SW: GET /api/jobs/123
    SW->>N: network first
    N-->>SW: JSON (or failure)
    SW-->>B: JSON, or cached copy, or offline error
    B->>B: render content into shell
```

पहली visit पर पृष्ठ सामान्य रूप से लोड होता है और service worker पृष्ठभूमि में install होता है, shell को precache करते हुए। बाद की visits पर, हर navigation का उत्तर network को छुए बिना shell cache से दिया जाता है, इसलिए frame तुरंत paint होता है। फिर shell की script सामग्री का अनुरोध करती है; service worker network आज़माता है, अगर इसके पास एक cached response है तो उस पर गिरता है, और shell या तो डेटा या एक offline state render करता है।

## उदाहरण

नीचे का service worker एक versioned shell को precache करता है, हर navigation के लिए shell serve करता है, jobs API के लिए एक cache fallback के साथ network-first उपयोग करता है, और activation पर पुराने shell caches हटाता है। build tooling सामान्य रूप से content hashes के साथ asset सूची उत्पन्न करेगी।

```typescript
/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const SHELL_VERSION = "shell-v42";
const DATA_CACHE = "data-v1";
const SHELL_URL = "/shell.html";
const SHELL_ASSETS = [SHELL_URL, "/assets/app.3f9c1a.js", "/assets/app.91ab07.css", "/assets/icons.svg"];

sw.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("shell-") && n !== SHELL_VERSION).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  if (event.data === "activate-new-shell") void sw.skipWaiting();
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(serveShell());
  } else if (url.pathname.startsWith("/api/jobs")) {
    event.respondWith(networkFirst(request));
  } else if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function serveShell(): Promise<Response> {
  const cached = await caches.match(SHELL_URL, { cacheName: SHELL_VERSION });
  return cached ?? fetch(SHELL_URL);
}

async function cacheFirst(request: Request): Promise<Response> {
  return (await caches.match(request)) ?? fetch(request);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? Response.json({ error: "offline" }, { status: 503 });
  }
}
```

पृष्ठ पक्ष service worker पंजीकृत करता है, shell के अंदर route करता है, और सामग्री को `<main>` element में render करता है। यह उपयोगकर्ता को बताता है जब एक नया shell प्रतीक्षा कर रहा हो बजाय उनके नीचे से कोड बदलने के।

```typescript
interface Job {
  id: string;
  customer: string;
  address: string;
  scheduledFor: string;
  status: "scheduled" | "in-progress" | "done";
}

const main = document.querySelector<HTMLElement>("main");
if (!main) throw new Error("shell markup missing <main>");

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status === 503 ? "You are offline" : `HTTP ${response.status}`);
  return (await response.json()) as T;
}

function card(title: string, lines: string[]): HTMLElement {
  const article = document.createElement("article");
  const heading = document.createElement("h2");
  heading.textContent = title;
  article.append(heading, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  return article;
}

async function renderRoute(target: HTMLElement, pathname: string): Promise<void> {
  target.setAttribute("aria-busy", "true");
  try {
    const match = /^\/jobs\/([\w-]+)$/.exec(pathname);
    if (match?.[1]) {
      const job = await loadJson<Job>(`/api/jobs/${match[1]}`);
      target.replaceChildren(card(job.customer, [job.address, job.scheduledFor, job.status]));
    } else {
      const jobs = await loadJson<Job[]>("/api/jobs?date=today");
      target.replaceChildren(...jobs.map((j) => card(j.customer, [j.address, j.status])));
    }
  } catch (error) {
    target.replaceChildren(card("Could not load", [error instanceof Error ? error.message : "Unknown error"]));
  } finally {
    target.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest("a[data-route]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  history.pushState(null, "", link.pathname);
  void renderRoute(main, link.pathname);
});
window.addEventListener("popstate", () => void renderRoute(main, location.pathname));

async function registerShell(): Promise<void> {
  if (!("serviceWorker" in navigator)) return; // the app still works, just without the offline shell
  const registration = await navigator.serviceWorker.register("/sw.js");
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(() => next.postMessage("activate-new-shell"));
      }
    });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
}

declare function showUpdateBanner(onAccept: () => void): void;

void renderRoute(main, location.pathname);
void registerShell();
```

एक technician की दूसरी visit पर, header, navigation, और ख़ाली job cards एक सेकंड के अंश में device से paint होते हैं। अगर basement में कोई signal नहीं, तो jobs सूची अंतिम cached response पर गिरती है, और shell किसी भी चीज़ के लिए एक offline संदेश दिखाता है जो इसने कभी नहीं देखी।

## कब उपयोग करें

- एक single-page application जिसके उपयोगकर्ता अक्सर लौटते हैं, जैसे email, messaging, project उपकरण, dashboards, और field apps।
- उपयोगकर्ता mobile या अविश्वसनीय networks पर हैं, और loading के दौरान एक ख़ाली screen एक वास्तविक लागत है।
- interface frame routes में स्थिर है, और सामग्री एक API से client पर render की जा सकती है।
- आप installable, offline-सक्षम व्यवहार चाहते हैं: home screen से launch, संक्षिप्त network गिरावटों से होकर काम।
- deployments इतने बार-बार हैं कि आपके पास shell assets को version और hash करने में सक्षम एक build pipeline है।

## कब उपयोग न करें

- सामग्री sites (समाचार, दस्तावेज़ीकरण, marketing पृष्ठ) जहाँ अधिकांश visits search से पहली visits हैं। [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/) या [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/) तेज़ पहली visits और बेहतर indexing देता है।
- ऐसे पृष्ठ जो ज़्यादातर कम interactivity वाली सामग्री हैं। [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/) या सादा server-rendered HTML बेहतर फिट है।
- जब “shell” app का अधिकांश हिस्सा होगा। अगर हर route का एक अलग layout है, तो cache करने के लिए कम स्थिर frame है।
- जब आप service worker अद्यतनों के प्रबंधन के लिए प्रतिबद्ध नहीं हो सकते। एक bugged service worker उपयोगकर्ताओं को एक टूटे संस्करण पर तब तक टिका सकता है जब तक यह ठीक और बदला न जाए।
- जब app को JavaScript के बिना काम करना हो। एक app shell डिज़ाइन से JavaScript-संचालित है; इसके बजाय [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) से शुरू करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| network गुणवत्ता से स्वतंत्र, लगभग तत्काल बार-बार के loads | पहली visit तेज़ नहीं, और अतिरिक्त service worker download के कारण धीमी हो सकती है |
| offline या ख़राब connections पर काम करता है, कम से कम frame के लिए | सामग्री को अभी भी network या एक सोची-समझी डेटा caching रणनीति चाहिए |
| प्रति visit bytes को केवल सामग्री तक घटाता है | client-rendered सामग्री search indexing और पहली-visit प्रदर्शन के लिए कमज़ोर है |
| एक native app जैसा महसूस होता है और installation का समर्थन करता है | service worker जीवनचक्र और cache versioning वास्तविक जटिलता जोड़ते हैं |
| स्थिर frame का गतिशील सामग्री से साफ़ अलगाव | अद्यतन ग़लत संभाले जाने पर पुराना कोड serve करने का जोखिम |

केंद्रीय तनाव बार-बार की visit की गति और पहली visit की गति और ताज़गी के बीच है। frame को device पर cache करना सौवीं visit को तेज़ और विश्वसनीय बनाता है, जबकि पहली visit installation और client-पक्ष rendering के लिए भुगतान करती है, और हर deployment को एक ऐसे cache से होकर फैलना होता है जिसे आप अब पूरी तरह नियंत्रित नहीं करते। मॉडल उन apps के लिए चमकता है जिनमें लोग रहते हैं और उन sites के लिए आपको लागत देता है जिनसे लोग गुज़रते हैं। कई टीमें अब दोनों को मिलाती हैं: गति और indexing के लिए पहली visit को server-render या stream करें, फिर एक service worker को उसके बाद हर visit के लिए shell cache करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **shell को छोटा रखें।** केवल वह जिसकी frame को ज़रूरत है: layout, navigation, महत्वपूर्ण CSS, routing, और rendering कोड। route-विशिष्ट तर्क को code-split करें और इसे आलस्य से लोड करें।
- **सब कुछ version करें।** content-hashed asset नाम और एक versioned cache नाम उपयोग करें, और activation पर पुराने caches हटाएँ।
- **अद्यतन flow की योजना बनाएँ।** एक नया service worker तब तक प्रतीक्षा करता है जब तक पुराने का उपयोग करने वाले सभी tabs बंद न हों। या तो इसे स्वीकार करें, या एक “Update available” banner दिखाएँ जो `skipWaiting` बुलाता है और reload करता है, जैसा उदाहरण में। बिना शर्त `skipWaiting` बुलाना पुराने पृष्ठों को नए कोड के साथ मिला सकता है।
- **एक बच निकलने का रास्ता रखें।** एक टूटे service worker को अपंजीकृत करने या बदलने का एक तरीक़ा ship करें, और service worker script को स्वयं कभी लंबे HTTP cache जीवनकाल के साथ cache न करें।
- **प्रति संसाधन सामग्री रणनीतियाँ चुनें।** job सूचियों के लिए network-first, संदर्भ डेटा के लिए stale-while-revalidate, hashed assets के लिए cache-first। Jake Archibald की offline cookbook इन रणनीतियों को सूचीबद्ध करती है।
- **offline states डिज़ाइन करें।** दिखाएँ कि क्या cached है, डेटा को इसकी आयु से चिह्नित करें, और चुपचाप विफल होने के बजाय उपयोगकर्ता बदलावों को बाद के sync के लिए queue करें।
- **plumbing के लिए एक library उपयोग करें।** Workbox precaching, routing, और एक navigation route helper प्रदान करता है जो navigations के लिए shell serve करता है।
- **मापें।** पहली-visit और बार-बार-visit metrics को अलग से देखें; पैटर्न एक को सुधारता है और दूसरे को नुक़सान पहुँचा सकता है।

## ज्ञात उपयोग

- गूगल के Progressive Web App मार्गदर्शन और नमूनों ने मॉडल प्रस्तुत किया, और Workbox इसे precaching और navigation routes के साथ लागू करता है।
- एंगुलर का service worker अपने cache से navigation अनुरोधों के लिए एक विन्यस्त index दस्तावेज़ serve करता है, जो framework रूप में app shell मॉडल है।
- स्थिर hosts पर deploy किए कई single-page applications हर route के लिए वही `index.html` serve करते हैं, उसी विचार का server-पक्ष आधा।
- क्रिएट रिएक्ट ऐप के मूल service worker setup ने build को precache किया और `index.html` पर एक fallback के साथ navigations का उत्तर दिया, एक दूसरे नाम से एक app shell।

## संबंधित पैटर्न

- [स्केलेटन स्क्रीन](../स्केलेटन-स्क्रीन/): डेटा लोड होने के दौरान shell के सामग्री क्षेत्र को placeholders से भरता है।
- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): पहली visits और indexing के लिए विकल्प; अक्सर मिलाया जाता है, server के पहले shell stream करने के साथ।
- [स्टैटिक साइट जनरेशन](../स्टैटिक-साइट-जनरेशन/): सामग्री-भारी, ज़्यादातर स्थिर sites के लिए एक बेहतर फिट।
- [आइलैंड्स आर्किटेक्चर](../आइलैंड्स-आर्किटेक्चर/): अलग-थलग interactive क्षेत्रों वाले server-rendered पृष्ठ, एक client-rendered shell से विपरीत ज़ोर।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): service worker और offline shell को एक कार्यशील आधार-रेखा पर एक संवर्धन के रूप में मानें।
- [कैश-असाइड](../कैश-असाइड/): service worker के अंदर सामग्री caching रणनीतियाँ उसी read-through तर्क का पालन करती हैं।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): network विफल होने पर shell घटी सामग्री के साथ काम करता रहता है।
- [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/): एक app shell अक्सर अपने सामग्री क्षेत्र में स्वतंत्र रूप से deploy किए micro-frontends होस्ट करता है।

## संदर्भ और आगे पढ़ने के लिए

- Addy Osmani और Matt Gaunt, “Instant Loading Web Apps with an Application Shell Architecture”, Chrome for Developers blog। <https://developer.chrome.com/blog/app-shell>
- Chrome for Developers, “Service workers and the application shell model”, Workbox दस्तावेज़ीकरण। <https://developer.chrome.com/docs/workbox/app-shell-model>
- web.dev, “Architecture”, Learn PWA course। <https://web.dev/learn/pwa/architecture>
- Alex Russell, “Progressive Web Apps: Escaping Tabs Without Losing Our Soul”, Infrequently Noted, 2015। <https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/>
- Jake Archibald, “The Offline Cookbook”, web.dev (अब शीर्षक “Common techniques to build offline applications”)। <https://web.dev/articles/offline-cookbook>
- Jeremy Keith, *Going Offline*, A Book Apart, 2018। <https://abookapart.com/products/going-offline>
- MDN Web Docs, “Service Worker API”। <https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API>
- Chrome for Developers, “workbox-routing”। <https://developer.chrome.com/docs/workbox/modules/workbox-routing>
- Wikipedia, “Progressive web app”। <https://en.wikipedia.org/wiki/Progressive_web_app>
