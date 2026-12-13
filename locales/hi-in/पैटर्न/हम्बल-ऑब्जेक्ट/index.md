---
title: हम्बल ऑब्जेक्ट
slug: हम्बल-ऑब्जेक्ट
category: testing
kind: pattern
summary: परखने में कठिन कोड (UI, timers, framework callbacks, I/O) से तर्क को एक अलग, आसानी से परखे जाने वाले घटक में ले जाएँ, पीछे एक पतला खोल छोड़ते हुए जो tests की ज़रूरत के लिए बहुत सरल हो।
aliases:
  - ह्यूम्बल ऑब्जेक्ट
  - विनम्र ऑब्जेक्ट
  - ह्यूम्बल डायलॉग
  - ह्यूम्बल एक्ज़ीक्यूटेबल
  - ह्यूम्बल व्यू
  - Humble Object
  - Humble Dialog
  - Humble Executable
  - Humble View
tags:
  - testability
  - unit-testing
  - separation-of-concerns
  - boundaries
related:
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - पैसिव-व्यू
  - मॉडल-व्यू-प्रेज़ेंटर
  - हेक्सागोनल-आर्किटेक्चर
  - टेस्ट-डबल
  - सीम
  - डिपेंडेंसी-इंजेक्शन
  - प्रेज़ेंटेशन-मॉडल
---
# हम्बल ऑब्जेक्ट

## सारांश

कुछ कोड इस कारण परखना कठिन है कि यह कहाँ चलता है: एक UI framework के अंदर, एक timer पर, एक message-queue callback में, एक डेटाबेस लेनदेन के पीछे। Humble Object पैटर्न ऐसे घटक को दो में बाँटता है। सारे निर्णय एक सादे object या फ़ंक्शन में चले जाते हैं जिसे आप जल्दी और सीधे परख सकते हैं। सीमा पर जो बचता है, humble object, केवल इनपुट इकट्ठा करता है, तर्क बुलाता है, और परिणाम लागू करता है, और इतना सरल रखा जाता है कि इसे मुश्किल से परखने की ज़रूरत होती है।

## अन्य नाम

ह्यूम्बल डायलॉग (Humble Dialog), Michael Feathers के 2002 के लेख “The Humble Dialog Box” से, जिसने यह विचार desktop dialogs पर लागू किया। Gerard Meszaros ने *xUnit Test Patterns* में इसे सामान्यीकृत किया और Humble Dialog, Humble Executable, और Humble Transaction Controller जैसे रूपांतरों के नाम दिए। ह्यूम्बल व्यू (Humble View) UI वास्तुकला चर्चाओं में आम है।

## उद्देश्य

तर्क को परखने योग्य बनाएँ जब यह एक ऐसे वातावरण से कसकर जुड़ा हो जो धीमा, asynchronous, या एक test में बनाने में अटपटा है, उस तर्क को उसे होस्ट करने वाले वातावरण-बद्ध कोड से अलग करके।

## समस्या

एक medical clinic appointments से पहले text-message अनुस्मारक भेजता है: एक 24 घंटे पहले और एक 2 घंटे पहले। एक निर्धारित job हर पाँच मिनट चलता है। पहला संस्करण ऐसा दिखता है:

```typescript
cron.schedule("*/5 * * * *", async () => {
  const { rows } = await db.query("select * from appointments where starts_at < now() + interval '25 hours'");
  for (const appt of rows) {
    const hoursLeft = (appt.starts_at.getTime() - Date.now()) / 3_600_000;
    if (appt.status === "canceled" || !appt.phone) continue;
    if (hoursLeft <= 24 && !(await alreadySent(appt.id, 24))) { /* format, send, record */ }
    if (hoursLeft <= 2 && !(await alreadySent(appt.id, 2))) { /* format, send, record */ }
  }
});
```

व्यावसायिक नियम एक cron callback के अंदर रहते हैं, SQL, system clock, और एक SMS client के साथ मिले हुए। “24-घंटे का अनुस्मारक न भेजें अगर appointment केवल तीन घंटे पहले book की गई थी” परखने के लिए आपको fixtures वाला एक डेटाबेस, एक नक़ली SMS server, callback को ट्रिगर करने का एक तरीक़ा, और `Date.now()` पर नियंत्रण चाहिए। हर test सेकंड लेता है और नाज़ुक है। इसलिए टीम तीन tests लिखती है, और वह bug जहाँ देर से book करने वाले मरीज़ों को एक मिनट में दो texts मिलते हैं production तक पहुँच जाता है।

वही आकार हर जगह दिखता है: एक React घटक जो एक event handler के अंदर छूट की गणना करता है, एक Lambda handler जो framework callback के अंदर validate और route करता है, एक message consumer जो broker client के handler के अंदर retries तय करता है। तर्क सरल है। वातावरण इस तक पहुँचना महँगा बनाता है।

## संदर्भ और प्रभावी कारक

- **कुछ वातावरण tests का विरोध करते हैं।** UI toolkits, schedulers, servers, message brokers, और लेनदेन को भारी setup, वास्तविक समय, या वास्तविक infrastructure चाहिए।
- **तर्क तेज़ tests का हक़दार है।** व्यावसायिक निर्णयों के कई मामले हैं और वे अक्सर बदलते हैं; उन्हें सस्ते, पूर्ण tests चाहिए।
- **mocks समस्या को ढक सकते हैं।** framework को mock करना आपको परखने देता है, लेकिन tests framework विवरणों से जुड़ते हैं और फिर भी तर्क को एक अटपटे host में चलाते हैं।
- **सीमा कोड को फिर भी मौजूद होना है।** किसी चीज़ को clock पढ़ना, डेटाबेस से पूछना, और संदेश भेजना है।
- **integration फिर भी मायने रखता है।** तर्क को अलग करना सिद्ध नहीं करता कि wiring काम करती है; आपको फिर भी वास्तविक सीमा के ज़रिए कुछ tests चाहिए।
- **अति-विभाजन पठनीयता की लागत लेता है।** हर दो-पंक्ति handler को दो घटकों में अलग करना सरल कोड को अनुसरण करना कठिन बनाता है।

## समाधान

परखने में कठिन घटक को दो हिस्सों में बाँटें:

- **परखने योग्य तर्क**: एक सादा फ़ंक्शन या object जो उसे चाहिए सब कुछ arguments के रूप में प्राप्त करता है (डेटा, वर्तमान समय, configuration) और निर्णयों को मानों के रूप में लौटाता है (क्या भेजना है, क्या render करना है, क्या commit करना है)। इसे framework का कोई ज्ञान नहीं।
- **Humble object**: वह हिस्सा जिसे अटपटे वातावरण में रहना ही है। यह वातावरण से इनपुट इकट्ठा करता है, तर्क बुलाता है, और लौटाए निर्णय पूरे करता है। इसमें परखने योग्य कोई conditionals नहीं; आदर्श रूप से यह सीधी-रेखा कोड है।

प्रतिभागी हैं:

- **Environment**: framework, scheduler, UI toolkit, या infrastructure जो humble object को बुलाता है।
- **Humble object**: वातावरण और तर्क के बीच एक पतला adapter।
- **तर्क घटक**: निकाले गए निर्णय, तेज़ [unit tests](https://en.wikipedia.org/wiki/Unit_testing) से सीधे परखे गए।
- **निर्णय मान**: सादा डेटा जो तर्क लौटाता है और humble object लागू करता है, जैसे भेजने के लिए अनुस्मारकों की एक सूची या प्रदर्शित करने के लिए एक view model।

हिस्सों को जोड़ने के दो तरीक़े हैं। पहले में, तर्क मान लौटाता है और humble object उन पर कार्य करता है, जो तर्क को एक शुद्ध फ़ंक्शन बनाता है और किसी [टेस्ट डबल](../टेस्ट-डबल/) की ज़रूरत नहीं। दूसरे में, तर्क एक interface (`view.showError(...)`) के ज़रिए humble object में वापस बुलाता है, और tests एक नक़ली view प्रतिस्थापित करते हैं। Meszaros दोनों का वर्णन करते हैं; पहला आमतौर पर परखने और तर्क करने में आसान है।

यह समान प्रविष्टियों से कैसे संबंधित है:

- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) एक वास्तुशिल्प शैली है जो एक पूरे program के पार सारे दुष्प्रभावों को एक बाहरी खोल में धकेलती है। Humble Object एक स्थानीय, testing-प्रेरित कदम है जिसे आप किसी भी अकेली अटपटी सीमा पर उठा सकते हैं, और निकाले गए तर्क का शुद्ध रूप से functional होना ज़रूरी नहीं।
- [पैसिव व्यू](../पैसिव-व्यू/) और [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) उपयोगकर्ता interfaces पर लागू Humble Object हैं: view humble बनता है, presenter तर्क रखता है।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/) में, adapters एक परखने योग्य core के इर्द-गिर्द humble भूमिका निभाते हैं।

## संरचना

```mermaid
flowchart LR
    Env["Environment<br/>(scheduler, UI, broker)"] --> H["Humble object<br/>gather, call, apply"]
    H -->|inputs as plain data| L["Logic<br/>pure decisions"]
    L -->|decisions as plain data| H
    H --> IO["Side effects<br/>(DB, SMS, DOM)"]
    T["Fast unit tests"] --> L
    IT["Few integration tests"] -.-> H
```

वातावरण humble object को बुलाता है। humble object जो चाहिए वह पढ़ता है, इसे सादे डेटा के रूप में तर्क को सौंपता है, सादा डेटा वापस प्राप्त करता है, और इसे लागू करता है। तेज़ unit tests सीधे तर्क को लक्षित करते हैं और हर नियम कवर करते हैं। धीमे integration tests की एक छोटी संख्या wiring जाँचने के लिए humble object का अभ्यास करती है।

## उदाहरण

पहले, निकाला गया तर्क। यह appointments, पहले से भेजे अनुस्मारकों का समूह, वर्तमान समय, और एक नीति लेता है, और भेजने के लिए अनुस्मारक लौटाता है। यह किसी clock, डेटाबेस, या network को नहीं छूता।

```typescript
// reminders/plan.ts
export interface Appointment {
  id: string;
  patientFirstName: string;
  phone: string | null;
  startsAt: Date;
  timeZone: string; // IANA zone of the clinic, for example "America/Chicago"
  status: "booked" | "canceled";
}

export interface ReminderPolicy {
  leadTimesHours: readonly number[]; // for example [24, 2]
}

export interface Reminder {
  key: string; // appointmentId:leadHours, used for idempotency
  appointmentId: string;
  phone: string;
  message: string;
}

const HOUR_MS = 3_600_000;

export function planReminders(
  appointments: readonly Appointment[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  policy: ReminderPolicy,
): Reminder[] {
  const reminders: Reminder[] = [];
  const leads = [...policy.leadTimesHours].sort((a, b) => a - b); // closest first

  for (const appt of appointments) {
    if (appt.status !== "booked" || !appt.phone) continue;
    const msUntilStart = appt.startsAt.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    // Only the closest due reminder matters; a late booking should not get two texts at once.
    const due = leads.find((lead) => msUntilStart <= lead * HOUR_MS);
    if (due === undefined) continue;

    const key = `${appt.id}:${due}`;
    if (alreadySent.has(key)) continue;

    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: appt.timeZone, weekday: "long", hour: "numeric", minute: "2-digit",
    }).format(appt.startsAt);
    reminders.push({
      key,
      appointmentId: appt.id,
      phone: appt.phone,
      message: `Hi ${appt.patientFirstName}, this is a reminder of your appointment on ${time}. Reply C to cancel.`,
    });
  }
  return reminders;
}
```

अगला, humble object। यह clock और डेटाबेस पढ़ता है, तर्क बुलाता है, और भेजता है। एक loop है और कोई व्यावसायिक निर्णय नहीं।

```typescript
// reminders/job.ts
import { planReminders, type Appointment } from "./plan";

interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}
interface SmsClient {
  send(to: string, body: string): Promise<void>;
}

export async function runReminderJob(db: Db, sms: SmsClient, now: Date = new Date()): Promise<number> {
  const { rows: appointments } = await db.query<Appointment>(
    `select id, patient_first_name as "patientFirstName", phone, starts_at as "startsAt",
            time_zone as "timeZone", status
       from appointments where starts_at between $1 and $1::timestamptz + interval '25 hours'`,
    [now],
  );
  const { rows: sent } = await db.query<{ key: string }>(
    "select key from reminders_sent where sent_at > $1::timestamptz - interval '2 days'", [now],
  );

  const reminders = planReminders(appointments, new Set(sent.map((r) => r.key)), now, { leadTimesHours: [24, 2] });

  for (const reminder of reminders) {
    await sms.send(reminder.phone, reminder.message);
    await db.query("insert into reminders_sent (key, sent_at) values ($1, $2) on conflict do nothing", [reminder.key, now]);
  }
  return reminders.length;
}

// Wiring, at the process entry point:
// cron.schedule("*/5 * * * *", () => runReminderJob(pool, smsClient));
```

नियमों के tests तेज़, synchronous हैं, और उन्हें किसी double की ज़रूरत नहीं। समय बस एक argument है।

```typescript
// reminders/plan.test.ts
import { describe, expect, it } from "vitest";
import { planReminders, type Appointment } from "./plan";

const policy = { leadTimesHours: [24, 2] } as const;
const now = new Date("2026-04-13T15:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: "appt-1", patientFirstName: "Sam", phone: "+15555550100",
  startsAt: hoursFromNow(20), timeZone: "America/Chicago", status: "booked", ...overrides,
});

describe("planReminders", () => {
  it("sends the 24-hour reminder once the window opens", () => {
    const [reminder] = planReminders([appointment()], new Set(), now, policy);
    expect(reminder?.key).toBe("appt-1:24");
    expect(reminder?.message).toContain("Tuesday");
  });

  it("sends only the 2-hour reminder for a late booking", () => {
    const reminders = planReminders([appointment({ startsAt: hoursFromNow(1.5) })], new Set(), now, policy);
    expect(reminders.map((r) => r.key)).toEqual(["appt-1:2"]);
  });

  it("does not resend a reminder that was already sent", () => {
    expect(planReminders([appointment()], new Set(["appt-1:24"]), now, policy)).toEqual([]);
  });

  it("skips canceled appointments and patients without a phone", () => {
    const appts = [appointment({ status: "canceled" }), appointment({ id: "appt-2", phone: null })];
    expect(planReminders(appts, new Set(), now, policy)).toEqual([]);
  });

  it("sends nothing for appointments that have already started", () => {
    expect(planReminders([appointment({ startsAt: hoursFromNow(-0.5) })], new Set(), now, policy)).toEqual([]);
  });
});
```

समस्या कथन का देर-से-booking bug अब एक एक-पंक्ति test है जो एक मिलीसेकंड में चलता है। humble `runReminderJob` को SQL और wiring सही है यह जाँचने के लिए एक वास्तविक test डेटाबेस और एक नक़ली SMS client के विरुद्ध एक या दो integration tests मिलते हैं।

## कब उपयोग करें

- तर्क एक framework callback, UI event handler, निर्धारित job, serverless handler, या message consumer के अंदर रहता है, और इसे परखने के लिए वह वातावरण शुरू करना पड़ता है।
- tests वास्तविक समय, threads, या asynchronous डिलीवरी पर निर्भर हैं, और इसके कारण धीमे या flaky हैं।
- आप पाते हैं कि आप व्यावसायिक नियमों की कुछ पंक्तियों तक पहुँचने के लिए एक framework के आंतरिक हिस्सों को mock कर रहे हैं।
- एक UI घटक rendering को उन गणनाओं या validation के साथ मिलाता है जो पूर्ण tests के हक़दार हैं।
- आप legacy कोड में tests जोड़ रहे हैं और एक अपरीक्षणीय host से नियम निकालने का एक सुरक्षित, क्रमिक तरीक़ा चाहिए।

## कब उपयोग न करें

- घटक में कोई वास्तविक तर्क नहीं; यह केवल एक framework को एक सर्विस से जोड़ता है। इसे बाँटना एक file जोड़ता है और कोई test मूल्य नहीं।
- वातावरण पहले से परखने में सस्ता है, जैसे एक शुद्ध फ़ंक्शन framework या तेज़, विश्वसनीय घटक testing वाली एक UI library।
- दिलचस्प जोखिम स्वयं integration है (SQL शुद्धता, framework configuration); तर्क निकालना उसे नहीं परखता, इसलिए इसके बजाय integration tests में निवेश करें।
- निकालने के लिए सीमा के पार इतनी वातावरण state पास करनी होगी कि तर्क घटक framework का एक दर्पण बन जाए।
- कोड एक अल्पकालिक prototype है जहाँ test निवेश वापस नहीं मिलेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तर्क को तेज़, नियतात्मक, पूर्ण tests मिलते हैं | जहाँ एक था वहाँ दो घटक |
| tests को कम या कोई test doubles नहीं चाहिए | humble हिस्से को फिर भी कुछ integration tests चाहिए |
| समय, यादृच्छिकता, और I/O स्पष्ट इनपुट बन जाते हैं | सीमा के पार डेटा map करना कोड जोड़ता है |
| तर्क दूसरे hosts (CLI, API, job) में फिर से उपयोग योग्य बन जाता है | तर्क समय के साथ humble पक्ष में वापस लीक हो सकता है |
| नीति और तंत्र के बीच सीमा को दृश्यमान बनाता है | अत्यधिक उपयोग सरल कोड को अनावश्यक परतों में खंडित करता है |

केंद्रीय तनाव यह है कि “humble” को कितना humble होना चाहिए। पैटर्न केवल तब काम करता है जब सीमा कोड इतना सरल हो कि इसका unit-test न करना एक उचित जोखिम हो। हर conditional जो खोल में वापस रेंगता है (“बस यहाँ इस एक मामले को छोड़ दें”) वह तर्क है जो अपने tests से बच निकला है। एक व्यावहारिक नियम: अगर humble object में एक पंक्ति एक ऐसे तरीक़े से ग़लत हो सकती है जिसे एक integration test पहले run पर नहीं पकड़ेगा, तो यह तर्क घटक में होती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **समय को डेटा के रूप में पास करें।** humble object में clock एक बार पढ़ें और `now` अंदर पास करें। यही यादृच्छिक संख्याओं, environment variables, और configuration के लिए है।
- **निर्णय लौटाएँ, प्रभाव नहीं।** अनुस्मारकों की एक सूची, एक view model, या एक command object पर assert करना एक mock को कॉलों की तुलना में आसान है।
- **खोल को सीधी-रेखा रखें।** लौटाए निर्णयों पर loops ठीक हैं; व्यावसायिक नियमों पर आधारित शाखाएँ नहीं।
- **प्रभावों को idempotent बनाएँ।** humble object निर्णय लागू करते हुए बीच में crash हो सकता है। `on conflict do nothing` के साथ `appt-1:24` जैसी keys फिर से चलाने को सुरक्षित रखती हैं।
- **खोल को कम लेकिन वास्तव में परखें।** वास्तविक infrastructure के विरुद्ध एक या दो integration tests wiring और query ग़लतियाँ पकड़ते हैं जो unit tests कभी नहीं पकड़ेंगे।
- **इसे एक legacy-कोड तकनीक के रूप में उपयोग करें।** Michael Feathers का [सीम](../सीम/) और sprout तकनीकें स्वाभाविक रूप से Humble Object के साथ जुड़ती हैं: पहले तर्क निकालें, फिर इसके इर्द-गिर्द tests बढ़ाएँ।
- **किनारे पर निर्भरताएँ inject करें।** humble object अपना डेटाबेस और clients parameters या [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) के ज़रिए प्राप्त करता है, जो इसके integration tests को सेट करना भी आसान बनाता है।
- **UIs के लिए, एक presentation पैटर्न चुनें।** [पैसिव व्यू](../पैसिव-व्यू/), [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/), और [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) एक view को humble बनाने के स्थापित तरीक़े हैं।

## ज्ञात उपयोग

- मॉडल-व्यू-प्रेज़ेंटर और Model-View-ViewModel frameworks, desktop और mobile platforms पर, views को humble रखते हैं ताकि presenters और view models का unit test हो सके।
- रॉबर्ट सी. मार्टिन की *Clean Architecture* presenters और views को वास्तुशिल्प सीमाओं पर Humble Object पैटर्न के एक अनुप्रयोग के रूप में वर्णित करती है।
- एडब्ल्यूएस लैम्ब्डा जैसे platforms के लिए serverless मार्गदर्शन आमतौर पर handler को पतला रखने और तर्क को अलग से परखने योग्य modules में ले जाने की सिफ़ारिश करता है, जो फ़ंक्शन handlers पर लागू यह पैटर्न है।
- गैरी बर्नहार्ट के “Boundaries” व्याख्यान ने उसी अलगाव पर बनी निकट संबंधित functional core और imperative shell शैली को लोकप्रिय बनाया।

## संबंधित पैटर्न

- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): एक शुद्ध core के साथ एक वास्तुकला-व्यापी शैली के रूप में लागू वही विभाजन।
- [पैसिव व्यू](../पैसिव-व्यू/): एक humble view जिसे presenter पूरी तरह चलाता है।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): वह presentation पैटर्न जो UI तर्क को humble view से बाहर ले जाता है।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): एक परखने योग्य मॉडल में view state और तर्क, एक पतले view के साथ जो इससे bind होता है।
- [हेक्सागोनल आर्किटेक्चर](../हेक्सागोनल-आर्किटेक्चर/): adapters एक परखने योग्य application core के इर्द-गिर्द humble objects हैं।
- [टेस्ट डबल](../टेस्ट-डबल/): तब चाहिए जब तर्क humble पक्ष में वापस बुलाता है; तब टाला जा सकता है जब यह मान लौटाता है।
- [सीम](../सीम/): उन जगहों के लिए legacy-कोड अवधारणा जहाँ आप tests के लिए व्यवहार बदल सकते हैं, अक्सर इस विभाजन से बनी।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): humble object को hard-coding के बिना infrastructure देता है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Humble Object और इसके रूपांतर। <http://xunitpatterns.com/Humble%20Object.html>
- Michael Feathers, “The Humble Dialog Box”, Object Mentor, 2002।
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004।
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। अध्याय “Presenters and Humble Objects”।
- Martin Fowler, “Passive View”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Gary Bernhardt, “Boundaries”, SCNA में व्याख्यान, 2012। <https://www.destroyallsoftware.com/talks/boundaries>
- Vladimir Khorikov, *Unit Testing: Principles, Practices, and Patterns*, Manning, 2020। controllers से domain तर्क अलग करने के humble object दृष्टिकोण पर चर्चा करती है। <https://www.manning.com/books/unit-testing>
- Wikipedia, “Separation of concerns”। <https://en.wikipedia.org/wiki/Separation_of_concerns>
