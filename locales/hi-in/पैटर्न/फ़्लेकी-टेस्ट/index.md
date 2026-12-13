---
title: फ़्लेकी टेस्ट
slug: फ़्लेकी-टेस्ट
category: anti-patterns
kind: anti-pattern
summary: एक स्वचालित परीक्षण जो एक ही कोड पर पास या विफल होता है, इस पर निर्भर करते हुए कि timing, क्रम, या environment क्या है बजाय इसके कि कोड सही है या नहीं।
aliases:
  - फ़्लेकी टेस्ट
  - अस्थिर परीक्षण
  - अनिश्चित परीक्षण
  - अनियमित परीक्षण
  - रुक-रुक कर विफल परीक्षण
  - Flaky Test
  - Nondeterministic Test
  - Erratic Test
  - Intermittent Test
tags:
  - testing
  - nondeterminism
  - continuous-integration
  - concurrency
related:
  - नाज़ुक-टेस्ट
  - आइसक्रीम-कोन
  - हर्मेटिक-टेस्ट
  - फ़्रेश-फ़िक्स्चर
  - शेयर्ड-फ़िक्स्चर
  - साझा-परिवर्तनशील-स्टेट
  - टेस्ट-डबल
  - बिज़ी-वेटिंग
---
# फ़्लेकी टेस्ट

## सारांश

एक flaky परीक्षण वह है जो ठीक उसी कोड के विरुद्ध पास और विफल दोनों हो सकता है। इसका परिणाम किसी ऐसी चीज़ पर निर्भर करता है जिसे परीक्षण नियंत्रित नहीं करता: एक asynchronous operation कितना समय लेता है, इससे पहले कौन से परीक्षण चले, क्या समय है, एक दूरस्थ सर्विस क्या लौटाती है, या threads संयोग से कैसे interleave होते हैं। एक अकेला flaky परीक्षण एक झुँझलाहट है; उनसे भरा एक suite उस मुख्य चीज़ को नष्ट करता है जिसके लिए परीक्षण हैं, जो एक भरोसेमंद संकेत है कि एक बदलाव ने कुछ तोड़ा।

## अन्य नाम

अनिश्चित परीक्षण (Nondeterministic Test), रुक-रुक कर विफल परीक्षण (Intermittent Test)। Gerard Meszaros *xUnit Test Patterns* में व्यापक परिवार को Erratic Test smell के रूप में catalog करते हैं, Interacting Tests, Resource Leakage, Resource Optimism, Unrepeatable Test, Test Run War, और Nondeterministic Test जैसे कारणों के साथ। लोग यह भी कहते हैं कि एक परीक्षण “flakes” या “flappy” है।

flaky को [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) से भ्रमित न करें। एक fragile परीक्षण कोड में एक असंबंधित बदलाव के बाद हर बार विफल होता है; यह निश्चित है लेकिन ग़लत चीज़ों से coupled है। एक flaky परीक्षण बिना किसी बदलाव के कुछ समय विफल होता है।

## लक्षण

- **“बस इसे फिर से चलाएँ।”** एक लाल build पर मानक प्रतिक्रिया retry दबाना है, और यह आमतौर पर हरा हो जाता है।
- **retry annotations और settings।** suite स्वचालित reruns configure करता है (Playwright में `retries: 3`, Jest में `jest.retryTimes`, एक `@Flaky` annotation) और किसी को याद नहीं क्यों।
- **स्थानीय रूप से पास, CI (continuous integration) में विफल।** या उलटा। CI मशीन धीमी है, अधिक cores हैं, परीक्षणों को समानांतर में चलाती है, या दूसरे समय क्षेत्र में बैठती है।
- **केवल पूरे suite में विफल।** परीक्षण अकेले पास होता है और एक विशेष अन्य परीक्षण के बाद चलने पर विफल होता है, या अकेले पास होता है और एक अलग क्रम में चलने पर विफल होता है।
- **दिन-के-समय विफलताएँ।** परीक्षण जो आधी रात के क़रीब, महीने के अंत में, 29 फ़रवरी को, या daylight saving समय बदलने के दिन टूटते हैं।
- **परीक्षणों में `sleep` calls।** `await delay(500)` जैसी निश्चित प्रतीक्षाएँ जिन्हें किसी ने “क्योंकि CI धीमा है” 2000 तक बढ़ाया।
- **एक quarantine सूची जो केवल बढ़ती है।** परीक्षण “अस्थायी रूप से” अक्षम किए जाते हैं और कभी नहीं लौटते।

## कारण

समस्या का पहला बड़ा अनुभवजन्य अध्ययन, Luo, Hariri, Eloussi, और Marinov (2014) द्वारा, 51 open-source projects में flaky परीक्षणों के सुधारों की जाँच करता है। जिन commits को वे वर्गीकृत कर सके, उनमें से 45% **async wait** समस्याएँ थीं, 20% **concurrency** समस्याएँ थीं, और 12% **परीक्षण क्रम निर्भरता** थीं। बाक़ी संसाधन leaks, network, समय, I/O, यादृच्छिकता, floating-point अंकगणित, और अक्रमित collections से आए। Fowler का “Eradicating Non-Determinism in Tests” कारणों को इसी तरह समूहित करता है:

- **asynchronous व्यवहार।** परीक्षण वह काम शुरू करता है जो बाद में समाप्त होता है (एक संदेश handler, एक debounce, एक background job) और फिर एक निश्चित sleep के बाद परिणाम जाँचता है। एक तेज़ मशीन पर sleep काफ़ी लंबा है; एक व्यस्त CI runner पर नहीं। एक निश्चित देरी के साथ polling [बिज़ी वेटिंग](../बिज़ी-वेटिंग/) का एक परीक्षण-side रूप है।
- **अलगाव की कमी।** परीक्षण एक database, एक file, एक port, एक cache, या एक module-स्तरीय variable साझा करते हैं। एक परीक्षण data पीछे छोड़ता है जो दूसरे के परिणाम को बदलता है। Meszaros इसे एक [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/) समस्या कहते हैं; कोड में यह आमतौर पर [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/) है।
- **परीक्षणाधीन सिस्टम में concurrency।** production कोड में एक वास्तविक [race condition](https://en.wikipedia.org/wiki/Race_condition) केवल कभी-कभी दिखती है। यहाँ flakiness परीक्षण का अपना काम बुरी तरह लेकिन ईमानदारी से करना है।
- **समय।** system घड़ी, समय क्षेत्रों, और calendar किनारे के मामलों पर calls।
- **दूरस्थ सर्विसें।** परीक्षण जो एक वास्तविक payment sandbox, एक साझा staging सर्विस, या सार्वजनिक internet को call करते हैं उन सिस्टमों के हर outage और धीमेपन को विरासत में पाते हैं।
- **अनिर्दिष्ट क्रम।** assertions जो एक ऐसे क्रम को मानते हैं जिसका कोड ने कभी वादा नहीं किया, उदाहरण के लिए `ORDER BY` के बिना एक SQL query से पंक्तियाँ, या समानांतर कार्यों से इकट्ठे परिणाम।
- **यादृच्छिकता।** एक निश्चित seed के बिना यादृच्छिक परीक्षण data, इसलिए एक दुर्लभ मान महीने में एक बार एक विफलता trigger करता है।
- **संसाधन leaks।** बंद न किए connections या timers जो अंततः एक pool को समाप्त करते हैं, इसलिए बाद के परीक्षण विफल होते हैं।

Luo et al. ने यह भी पाया कि अधिकांश flaky परीक्षण (78%) लिखे जाने के क्षण से flaky थे, जो सुझाता है कि सुधार इस बात से शुरू होता है कि परीक्षण कैसे लिखे जाते हैं, केवल पुराने वालों की मरम्मत कैसे की जाती है उससे नहीं।

## परिणाम

- **खोया संकेत।** John Micco ने 2016 में Google Testing Blog पर रिपोर्ट किया कि Google पर सभी परीक्षण runs का लगभग 1.5% एक flaky परिणाम देता था, कि लगभग 16% परीक्षणों में कुछ स्तर की flakiness थी, और कि post-submit परीक्षण में देखे गए pass-to-fail संक्रमणों के लगभग 84% में एक flaky परीक्षण शामिल था। जब अधिकांश लाल शोर है, लोग लाल को अनदेखा करना सीख जाते हैं।
- **छिपे वास्तविक bugs।** अगर मूल कारण production कोड में एक race है, तो परीक्षण को अनदेखा करने का मतलब एक production bug को अनदेखा करना है। Jeff Listfield “Where do our flaky tests come from?” (2017) में यह बिंदु बनाते हैं।
- **बर्बाद समय।** engineers उन विफलताओं को debug करते हैं जिनका उनके बदलाव से कोई लेना-देना नहीं, और pipelines reruns पर compute खर्च करती हैं।
- **धीमी delivery।** merges retries के पीछे कतार में लगते हैं, और टीमें मैन्युअल अनुमोदन चरण जोड़ती हैं क्योंकि वे अब स्वचालन पर भरोसा नहीं करतीं।
- **coverage क्षय।** quarantined और हटाए परीक्षण अपना coverage साथ ले जाते हैं, अक्सर सिस्टम के सबसे जोखिम भरे, सबसे समवर्ती भागों के लिए।

## उदाहरण

एक reminder सर्विस एक appointment से 24 घंटे पहले एक email निर्धारित करती है। नीचे के परीक्षण जल्दी में लिखे गए और अधिकांश समय पास होते हैं।

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }

export const scheduled: Appointment[] = []; // module-level store

export class ReminderService {
  constructor(private readonly mailer: Mailer) {}

  book(appt: Appointment): void {
    scheduled.push(appt);
    // Fire-and-forget: the caller cannot wait for this.
    void this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = Date.now() + 24 * 60 * 60 * 1000;
    return scheduled.filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ReminderService, scheduled, type Mailer } from "./reminders.js";

const sent: string[] = [];
const slowMailer: Mailer = {
  async send(to) {
    await new Promise((r) => setTimeout(r, Math.random() * 80)); // simulated SMTP latency
    sent.push(to);
  },
};

test("booking sends a confirmation", async () => {
  new ReminderService(slowMailer).book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-01-01T09:00:00Z") });
  await new Promise((r) => setTimeout(r, 50)); // usually long enough
  assert.deepEqual(sent, ["ana@example.test"]);
});

test("appointment tomorrow morning is due", () => {
  const tomorrow9am = new Date();
  tomorrow9am.setDate(tomorrow9am.getDate() + 1);
  tomorrow9am.setHours(9, 0, 0, 0);
  const svc = new ReminderService(slowMailer);
  svc.book({ id: "b2", patientEmail: "ben@example.test", startsAt: tomorrow9am });
  assert.equal(svc.due().length, 1);
});
```

उन तरीकों को गिनें जिनसे यह flake हो सकता है:

1. पहला परीक्षण एक send के लिए 50 ms प्रतीक्षा करता है जो 80 ms तक लेता है। यह लगभग 60% समय पास होता है, एक तेज़ laptop पर अधिक जहाँ लोग इसे लिखते हैं, CI पर कम।
2. दूसरा परीक्षण केवल तभी देय है जब कल 9:00 अभी से 24 घंटों के भीतर है, जो आज 9:00 के बाद सही है और इससे पहले विफल होता है। यह दोपहर में पास होता है और एक सुबह के CI run में विफल होता है, और एक अलग समय क्षेत्र में सीमा खिसकती है।
3. `scheduled` process में हर परीक्षण द्वारा साझा है। पहले परीक्षण को दूसरे से पहले चलाएँ और `due()` दोनों appointments देखता है; 2030 वाला देय नहीं है, इसलिए गिनती संयोग से अभी भी 1 है, जब तक कोई एक तीसरा परीक्षण नहीं जोड़ता जो एक निकट appointment book करता है।
4. दूसरे परीक्षण से देर से `send` `sent` में उतरता है जबकि एक अन्य परीक्षण उस पर assert कर रहा है।

## रीफ़ैक्टर किया गया समाधान

इलाज अनिश्चितता के हर स्रोत को एक स्पष्ट input बनाना है जिसे परीक्षण नियंत्रित करता है। Fowler की सलाह और Luo et al. का सुधार data सहमत हैं: एक अवधि के बजाय एक शर्त की प्रतीक्षा करें, समय inject करें, स्थिति को अलग करें, और दूरस्थ सर्विसों को [टेस्ट डबल](../टेस्ट-डबल/) से बदलें।

```typescript
// reminders.ts
export interface Appointment { id: string; patientEmail: string; startsAt: Date }
export interface Mailer { send(to: string, subject: string): Promise<void> }
export interface Clock { now(): Date }
export interface AppointmentStore { add(a: Appointment): void; all(): readonly Appointment[] }

export class InMemoryAppointmentStore implements AppointmentStore {
  readonly #items: Appointment[] = [];
  add(a: Appointment): void { this.#items.push(a); }
  all(): readonly Appointment[] { return [...this.#items]; }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class ReminderService {
  constructor(
    private readonly mailer: Mailer,
    private readonly store: AppointmentStore,
    private readonly clock: Clock,
  ) {}

  // Returns the promise so callers (and tests) can await completion.
  async book(appt: Appointment): Promise<void> {
    this.store.add(appt);
    await this.mailer.send(appt.patientEmail, "Appointment booked");
  }

  due(): Appointment[] {
    const cutoff = this.clock.now().getTime() + DAY_MS;
    return this.store.all().filter((a) => a.startsAt.getTime() <= cutoff);
  }
}
```

```typescript
// reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAppointmentStore, ReminderService, type Clock, type Mailer } from "./reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: string[] = [];
  async send(to: string): Promise<void> { this.sent.push(to); }
}

const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Fresh fixture: every test builds its own world.
function setup(nowIso = "2030-03-10T12:00:00Z") {
  const mailer = new RecordingMailer();
  const service = new ReminderService(mailer, new InMemoryAppointmentStore(), fixedClock(nowIso));
  return { mailer, service };
}

test("booking sends a confirmation", async () => {
  const { mailer, service } = setup();
  await service.book({ id: "a1", patientEmail: "ana@example.test", startsAt: new Date("2030-03-12T09:00:00Z") });
  assert.deepEqual(mailer.sent, ["ana@example.test"]);
});

test("appointment within 24 hours is due, one just outside is not", async () => {
  const { service } = setup("2030-03-10T12:00:00Z");
  await service.book({ id: "in", patientEmail: "b@example.test", startsAt: new Date("2030-03-11T12:00:00Z") });
  await service.book({ id: "out", patientEmail: "c@example.test", startsAt: new Date("2030-03-11T12:00:00.001Z") });
  assert.deepEqual(service.due().map((a) => a.id), ["in"]);
});
```

हर परीक्षण अब अपने store, अपने mailer, और अपनी घड़ी का स्वामी है (एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/))। कोई sleeps नहीं: `book` एक promise लौटाता है, इसलिए परीक्षण वास्तविक पूर्णता की प्रतीक्षा करता है। समय सीमा का ठीक, millisecond तक परीक्षण होता है, और परिणाम Tokyo में रात 3 बजे और Chicago में दोपहर में एक जैसा है। production कोड भी बेहतर हुआ: callers अब एक विफल पुष्टि email को एक fire-and-forget promise में खोने के बजाय संभाल सकते हैं।

जब आप वास्तव में पूर्णता की प्रतीक्षा नहीं कर सकते (एक बाहरी सिस्टम बाद में एक संदेश संसाधित करता है, या एक browser asynchronously render करता है), तो एक निश्चित समय sleep करने के बजाय एक उदार समग्र timeout और एक छोटे अंतराल के साथ शर्त के लिए poll करें। Playwright जैसे browser उपकरण इसे auto-waiting assertions के रूप में बनाते हैं; आपके अपने कोड में timers के लिए, नकली timers (जैसे Jest के timer mocks या `node:test` mock timers में) आपको समय को निश्चित रूप से आगे बढ़ाने देते हैं।

एक मौजूदा flaky suite के लिए:

1. **मापें।** प्रति commit प्रति परीक्षण pass और fail दर्ज करें। एक परीक्षण जो एक ही commit पर पास और विफल दोनों हुआ परिभाषा से flaky है।
2. **एक स्वामी और एक समय-सीमा के साथ quarantine करें।** इसे merge-blocking पथ से बाहर ले जाएँ ताकि यह भरोसे को कम करना बंद करे, लेकिन इसे एक bug की तरह track करें। अनुवर्ती के बिना quarantine अतिरिक्त चरणों के साथ हटाना है।
3. **पुनरुत्पादित करें।** इसे सैकड़ों बार चलाएँ, यादृच्छिक क्रम में, समानांतर में, CPU तनाव के अंतर्गत, घड़ी को किनारे के मामलों पर set करके। अधिकांश flaky परीक्षणों को माँग पर विफल किया जा सकता है।
4. **कारण ठीक करें, लक्षण नहीं।** एक timeout बढ़ाना या एक retry जोड़ना समस्या छिपाता है। अगर कारण production कोड में एक race है, तो आपने एक वास्तविक bug पाया है।
5. **रोकें।** CI में परीक्षण क्रम को यादृच्छिक करें, merge से पहले नए परीक्षणों को कई बार चलाएँ, और परीक्षण कोड में sleeps और सीधी घड़ी calls के लिए lint करें।

## कब उपयोग करें

आप कभी एक flaky परीक्षण नहीं चाहते, लेकिन कुछ flakiness सहना एक जानबूझकर समझौता हो सकता है:

- **वास्तविक बाहरी सिस्टमों के विरुद्ध उच्च-स्तरीय परीक्षण।** एक भागीदार के सैंडबॉक्स के विरुद्ध एक रात्रि [स्मोक टेस्ट](../स्मोक-टेस्ट/) कभी-कभी विफल होगा क्योंकि सैंडबॉक्स बंद है। यह स्वीकार्य है अगर यह मर्ज-अवरोधक पथ के बाहर है और विफलताओं को परिवेश समस्याओं के रूप में छाँटा जाता है।
- **कॉनकरेंसी बग खोजने के लिए डिज़ाइन किए परीक्षण।** तनाव परीक्षण और यादृच्छिक शेड्यूलर जानबूझकर अनिश्चित हैं। वे एक अलग सूट में होने चाहिए, हर रन पर लॉग किए एक निश्चित सीड के साथ ताकि विफलताओं को दोबारा चलाया जा सके।
- **यादृच्छिक सीड के साथ गुण-आधारित और फ़ज़ परीक्षण।** [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) हर रन पर नए इनपुट खोजता है; जब यह एक विफलता पाता है, तो टूल सीड और एक सिकोड़ा मामला रिपोर्ट करता है। यह उपयोगी अनिश्चितता है, जब तक पाई गई विफलताएँ हमेशा ठीक की जाती हैं।
- **एक सुधार प्रगति में होने के दौरान अल्पकालिक संगरोध।** ट्रैकिंग के साथ स्वचालित पुनःप्रयास पाइपलाइन को कुछ दिनों तक चलते रख सकता है जबकि कोई मूल कारण का स्वामी है।

## कब उपयोग न करें

- **merge-blocking suite में।** हर परीक्षण जो एक merge को रोकता है निश्चित होना चाहिए, अन्यथा द्वार अर्थहीन है।
- **जब retries स्थायी हो गए हैं।** बिना ticket और बिना स्वामी के एक retry नीति वास्तविक bugs छिपाती है और compute जलाती है।
- **जब एक परीक्षण एक निश्चित समय के लिए sleep करता है।** sleep को एक awaited promise, एक event, या शर्त पर एक सीमित poll से बदलें।
- **जब परीक्षण परिवर्तनशील स्थिति साझा करते हैं।** हर परीक्षण को अपना data, ports, directories, और in-memory stores दें।
- **जब कोड घड़ी, यादृच्छिकता, या environment को सीधे पढ़ता है।** उन्हें inject करें ताकि परीक्षण उन्हें निश्चित कर सकें।

## संबंधित पैटर्न

- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): असंबंधित बदलावों के बाद निश्चित रूप से विफल होता है; flaky परीक्षण बिना बदलावों के यादृच्छिक रूप से विफल होते हैं।
- [आइसक्रीम कोन](../आइसक्रीम-कोन/): browser और end-to-end परीक्षणों से भरे शीर्ष-भारी suites flakiness का सबसे बड़ा स्रोत हैं।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): परीक्षण जो अपने बाहर किसी चीज़ पर निर्भर नहीं हैं अधिकांश environmental flakiness हटाते हैं।
- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): प्रति परीक्षण नई स्थिति बनाना क्रम निर्भरता हटाता है।
- [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/): परीक्षणों में setup साझा करना interacting परीक्षणों का सामान्य मार्ग है।
- [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): कई concurrency flakes के पीछे production-कोड anti-pattern, और क्रम निर्भरता के पीछे परीक्षण-कोड वाला।
- [टेस्ट डबल](../टेस्ट-डबल/): घड़ियों और mailers जैसे धीमे, दूरस्थ, या अनिश्चित सहयोगियों को बदलता है।
- [बिज़ी वेटिंग](../बिज़ी-वेटिंग/): परीक्षणों में sleep-and-check loops इसकी बर्बादी और नाज़ुकता साझा करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Qingzhou Luo, Farah Hariri, Lamyaa Eloussi, और Darko Marinov, “An Empirical Analysis of Flaky Tests”, *Proceedings of the 22nd ACM SIGSOFT International Symposium on Foundations of Software Engineering (FSE)*, 2014। <https://doi.org/10.1145/2635868.2635920>
- John Micco, “Flaky Tests at Google and How We Mitigate Them”, Google Testing Blog, 2016। <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Jeff Listfield, “Where do our flaky tests come from?”, Google Testing Blog, 2017। <https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html>
- Martin Fowler, “Eradicating Non-Determinism in Tests”, martinfowler.com, 2011। <https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Erratic Test smell और इसके कारण। <http://xunitpatterns.com/Erratic%20Test.html>
- Owain Parry, Gregory M. Kapfhammer, Michael Hilton, और Phil McMinn, “A Survey of Flaky Tests”, *ACM Transactions on Software Engineering and Methodology*, 2021। <https://doi.org/10.1145/3476105>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020। hermetic परीक्षणों, परीक्षण आकारों, और flakiness को कवर करता है। <https://abseil.io/resources/swe-book>
- Playwright दस्तावेज़ीकरण, “Auto-waiting”। <https://playwright.dev/docs/actionability>
- Jest दस्तावेज़ीकरण, “Timer Mocks”। <https://jestjs.io/docs/timer-mocks>
- Wikipedia, “Flaky test”। <https://en.wikipedia.org/wiki/Flaky_test>
