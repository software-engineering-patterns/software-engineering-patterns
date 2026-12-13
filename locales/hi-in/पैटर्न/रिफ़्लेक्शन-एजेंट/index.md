---
title: रिफ़्लेक्शन (एजेंट)
slug: रिफ़्लेक्शन-एजेंट
category: ai-and-ml
kind: pattern
summary: एक language model से अपने प्रयास की आलोचना करवाएँ, जहाँ संभव हो परीक्षणों या जाँचों से प्रतिक्रिया का उपयोग करते हुए, और उस आलोचना को एक संशोधित प्रयास में खिलाएँ।
aliases:
  - चिंतन
  - आत्म-चिंतन
  - आत्म-आलोचना
  - सेल्फ़-रिफ़ाइन
  - रिफ़्लेक्शन
  - Reflection
  - Self-Reflection
  - Self-Critique
  - Self-Refine
  - Reflexion
tags:
  - llm
  - agents
  - self-correction
  - evaluation
related:
  - इवैल्यूएटर-ऑप्टिमाइज़र
  - llm-ऐज़-ए-जज
  - ऑटोनॉमस-एजेंट
  - react
  - एजेंट-मेमोरी
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
  - रिफ़्लेक्शन
---
# रिफ़्लेक्शन (एजेंट)

## सारांश

Reflection पैटर्न में, एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) एक प्रयास उत्पन्न करता है, फिर उस प्रयास की जाँच करता है और इस बारे में एक आलोचना लिखता है कि क्या ग़लत है और इसे कैसे ठीक करना है, फिर आलोचना से सूचित एक संशोधित प्रयास उत्पन्न करता है। loop तब तक दोहराता है जब तक काम पास न हो या एक सीमा न पहुँचे। reflection सबसे अच्छा तब काम करता है जब आलोचना model की अपने बारे में राय के बजाय वास्तविक प्रतिक्रिया में आधारित हो, जैसे विफल परीक्षण, सत्यापक त्रुटियाँ, या tool output।

## अन्य नाम

आत्म-चिंतन (self-reflection), आत्म-आलोचना (self-critique), सेल्फ़-रिफ़ाइन (Self-Refine), रिफ़्लेक्शन (Reflexion)। यह पृष्ठ language-model agents के बारे में है। यह architectural अर्थ में [रिफ़्लेक्शन](../रिफ़्लेक्शन/) से असंबंधित है (एक program run time पर अपनी संरचना का निरीक्षण और संशोधन करता है), जो नाम साझा करता है।

## उद्देश्य

जाँचने योग्य ग़लतियों वाले कार्यों पर model output की गुणवत्ता सुधारें, हर विफल प्रयास को स्पष्ट, लिखित सबक़ों में बदलकर जिनका अगला प्रयास उपयोग कर सके, model को फिर से प्रशिक्षित किए बिना।

## समस्या

एक अस्पताल staffing टीम बाधाओं की एक सूची से साप्ताहिक nurse rosters का मसौदा बनाने के लिए एक model का उपयोग करती है: प्रति shift न्यूनतम staff, कोई पाँच से अधिक shifts काम नहीं करता, shifts के बीच कम से कम 11 घंटे का विश्राम, हर रात की shift पर एक charge nurse, और अनुरोधित छुट्टी के दिन। पहली कोशिश में model एक roster उत्पन्न करता है जो ठीक दिखता है और तीन नियमों का उल्लंघन करता है: एक nurse को रात की shift के बाद एक सुबह की shift (नौ घंटे का विश्राम) के लिए निर्धारित किया गया है, मंगलवार रात कोई charge nurse नहीं है, और किसी ने जिसने शनिवार की छुट्टी माँगी वह उस दिन काम कर रहा है।

शुरू से फिर से पूछना शायद ही कभी मदद करता है: नया roster कुछ समस्याएँ ठीक करता है और दूसरी लाता है, क्योंकि कुछ भी model को नहीं बताता कि पिछली बार क्या ग़लत हुआ। model से “क्या आप निश्चित हैं?” पूछना और भी कम मदद करता है: यह अक्सर माफ़ी माँगता है और सही assignments बदलता है, या टूटे roster को वैध घोषित करता है। जो काम करता है वह है जो एक मानव scheduler करता है: मसौदे को नियमों के विरुद्ध जाँचें, विशिष्ट उल्लंघनों का नाम दें, सोचें कि वे क्यों हुए (“मैंने रात की shifts अंत में भरीं, charge nurses पहले ही उपयोग हो जाने के बाद”), और उस सबक़ को ध्यान में रखकर मसौदा फिर से करें।

## संदर्भ और प्रभावी कारक

- **पहले मसौदे अक्सर निकट लेकिन ग़लत होते हैं।** models अक्सर एक बाधित कार्य का अधिकांश हिस्सा सही और कुछ विवरण ग़लत करते हैं।
- **प्रतिक्रिया गुणवत्ता बहुत भिन्न होती है।** एक विफल परीक्षण या एक बाधा जाँचक सटीक है; अपने काम के बारे में एक model की राय कमज़ोर साक्ष्य है।
- **models उन ग़लतियों को ठीक कर सकते हैं जिनके बारे में उन्हें बताया जाता है।** एक ठोस त्रुटि दिए जाने पर, एक model आमतौर पर इसे सुधारता है।
- **models बिना सहायता के अपनी ग़लतियाँ खोजने में ख़राब हैं।** Huang और सहयोगियों के अनुसंधान ने पाया कि तर्क कार्यों पर आंतरिक आत्म-सुधार, बाहरी प्रतिक्रिया के बिना, अक्सर मदद करने में विफल होता है और कभी-कभी नुक़सान पहुँचाता है।
- **हर पुनरावृत्ति एक model call खर्च करती है** और latency जोड़ती है।
- **सबक़ स्थानांतरित हो सकते हैं।** एक कार्य पर सीखा सबक़ (“पहले रातें निर्धारित करें”) अक्सर अगले पर लागू होता है।

## समाधान

generation को प्रयास, मूल्यांकन, चिंतन, और संशोधन के एक loop में लपेटें:

1. **प्रयास।** actor model एक समाधान उत्पन्न करता है।
2. **मूल्यांकन।** प्रयास को सर्वोत्तम उपलब्ध संकेत से जाँचें: नियतात्मक सत्यापक, unit परीक्षण, एक compiler, tool परिणाम, या, जब कुछ बेहतर मौजूद न हो, एक आलोचक prompt या [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/)।
3. **चिंतन।** model को प्रयास और मूल्यांकन दें, और इससे एक छोटा निदान लिखने को कहें: क्या ग़लत हुआ, क्यों, और अलग क्या करना है। चिंतन text है, एक नया समाधान नहीं।
4. **संशोधन।** कार्य, पिछले प्रयास, और अब तक के चिंतनों के साथ actor को फिर से चलाएँ।
5. **रुकें** जब मूल्यांकन पास हो, जब मूल्यांकन सुधरना बंद हो, या एक निश्चित संख्या के rounds के बाद।

प्रतिभागी हैं:

- **Actor**: प्रयास उत्पन्न करने वाला model।
- **Evaluator**: कुछ भी जो एक प्रयास का न्याय करता है। आदर्श रूप से बाहरी और नियतात्मक।
- **Reflector**: वह model (अक्सर वही, एक अलग prompt के साथ) जो मूल्यांकन परिणामों को सबक़ों में बदलता है।
- **चिंतन memory**: संचित सबक़, episode के बाक़ी हिस्से के लिए रखे गए और वैकल्पिक रूप से भविष्य के कार्यों के लिए बनाए रखे गए ([एजेंट मेमोरी](../एजेंट-मेमोरी/))।
- **नियंत्रक**: loop, रुकने का नियम, और पुनरावृत्ति सीमा।

दो प्रभावशाली पेपर क्षेत्र को परिभाषित करते हैं। Self-Refine (Madaan और सहयोगी) एक ही कार्य के भीतर उत्पन्न करने, ख़ुद को प्रतिक्रिया देने, और परिष्कृत करने के लिए एक ही model का उपयोग करता है। Reflexion (Shinn और सहयोगी) में एक agent विफल परीक्षणों के बाद मौखिक चिंतन लिखता है, परीक्षण परिणामों जैसे संकेतों का उपयोग करते हुए, और उन्हें एक episodic memory में रखता है ताकि बाद के परीक्षण सुधरें: weight अद्यतनों के बजाय प्राकृतिक भाषा में किया गया एक प्रकार का [reinforcement learning](https://en.wikipedia.org/wiki/Reinforcement_learning)।

यह [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/) से कैसे भिन्न है? Evaluator-Optimizer दो विशिष्ट भूमिकाओं वाला एक workflow है (एक model उत्पन्न करता है, दूसरा मूल्यांकन करता है और प्रतिक्रिया लौटाता है) और इसका focus उनके बीच का प्रतिक्रिया loop है। Reflection agent के अपना निदान लिखने और उन सबक़ों को आगे ले जाने पर केंद्रित है। व्यवहार में वे मिश्रित होते हैं, और कई सिस्टम दोनों उपयोग करते हैं: एक बाहरी evaluator तथ्य प्रदान करता है, और agent उन पर चिंतन करता है।

## संरचना

```mermaid
flowchart TD
    Task[Task] --> Act[Actor: produce attempt]
    Mem[(Reflection memory)] --> Act
    Act --> Eval[Evaluator: tests, validators, critic]
    Eval -->|passes| Done[Return attempt]
    Eval -->|fails| Refl[Reflector: diagnose and write lesson]
    Refl --> Mem
    Refl --> Limit{Rounds left?}
    Limit -->|yes| Act
    Limit -->|no| Best[Return best attempt with remaining issues]
```

evaluator तय करता है; reflector समझाता है; actor सुधारता है। सबक़ memory में बहते हैं, इसलिए अगला प्रयास हर पिछला निदान देखता है, केवल नवीनतम त्रुटि सूची नहीं। loop अब तक देखा सबसे अच्छा प्रयास रखता है, क्योंकि एक संशोधन के बेहतर होने की गारंटी नहीं।

## उदाहरण

roster generator अपने evaluator के रूप में एक नियतात्मक सत्यापक का उपयोग करता है, जो पैटर्न का सबसे मज़बूत रूप है। जिन सबक़ों ने मदद की वे भविष्य के सप्ताहों के लिए सहेजे जाते हैं।

```typescript
interface Nurse { id: string; name: string; isChargeNurse: boolean; daysOff: string[] }
interface ShiftDef { id: string; date: string; kind: "early" | "late" | "night"; start: string; end: string; minStaff: number }
interface Assignment { shiftId: string; nurseIds: string[] }
type Roster = Assignment[];

interface Violation { rule: string; detail: string }

interface Llm {
  json<T>(system: string, user: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface LessonStore {
  recent(topic: string, limit: number): Promise<string[]>;
  save(topic: string, lesson: string): Promise<void>;
}

const HOUR = 3_600_000;

export function validateRoster(roster: Roster, nurses: Nurse[], shifts: ShiftDef[]): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(shifts.map((s) => [s.id, s]));
  const perNurse = new Map<string, ShiftDef[]>();

  for (const shift of shifts) {
    const assigned = roster.find((a) => a.shiftId === shift.id)?.nurseIds ?? [];
    if (assigned.length < shift.minStaff) {
      violations.push({ rule: "min-staff", detail: `${shift.id} has ${assigned.length}, needs ${shift.minStaff}` });
    }
    if (shift.kind === "night" && !assigned.some((id) => nurses.find((n) => n.id === id)?.isChargeNurse)) {
      violations.push({ rule: "charge-nurse", detail: `${shift.id} has no charge nurse` });
    }
    for (const id of assigned) {
      const nurse = nurses.find((n) => n.id === id);
      if (!nurse) violations.push({ rule: "unknown-nurse", detail: `${id} on ${shift.id}` });
      else if (nurse.daysOff.includes(shift.date)) violations.push({ rule: "day-off", detail: `${nurse.name} requested ${shift.date} off` });
      perNurse.set(id, [...(perNurse.get(id) ?? []), shift]);
    }
  }

  for (const [id, worked] of perNurse) {
    if (worked.length > 5) violations.push({ rule: "max-shifts", detail: `${id} works ${worked.length} shifts` });
    const ordered = [...worked].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < ordered.length; i++) {
      const rest = (Date.parse(ordered[i].start) - Date.parse(ordered[i - 1].end)) / HOUR;
      if (rest < 11) violations.push({ rule: "rest", detail: `${id}: ${rest}h between ${ordered[i - 1].id} and ${ordered[i].id}` });
    }
  }
  // Every assignment must reference a real shift.
  for (const a of roster) if (!byId.has(a.shiftId)) violations.push({ rule: "unknown-shift", detail: a.shiftId });
  return violations;
}

export async function draftRoster(
  llm: Llm,
  lessons: LessonStore,
  nurses: Nurse[],
  shifts: ShiftDef[],
  maxRounds = 4,
): Promise<{ roster: Roster; violations: Violation[]; rounds: number }> {
  const task = `Nurses:\n${JSON.stringify(nurses)}\nShifts:\n${JSON.stringify(shifts)}`;
  const pastLessons = await lessons.recent("roster", 5);
  const reflections: string[] = [];
  let best: { roster: Roster; violations: Violation[] } | undefined;
  let previous: { roster: Roster; violations: Violation[] } | undefined;

  for (let round = 1; round <= maxRounds; round++) {
    const roster = await llm.json<Roster>(
      "Produce a weekly nurse roster as JSON: [{shiftId, nurseIds}]. Rules: minimum staff per shift, " +
        "max 5 shifts per nurse, at least 11 hours rest between shifts, a charge nurse on every night shift, " +
        "respect requested days off.\n" +
        (pastLessons.length ? `Lessons from earlier weeks:\n- ${pastLessons.join("\n- ")}\n` : "") +
        (reflections.length ? `Your reflections on failed attempts this week:\n- ${reflections.join("\n- ")}` : ""),
      previous ? `${task}\nPrevious attempt:\n${JSON.stringify(previous.roster)}` : task,
    );

    const violations = validateRoster(roster, nurses, shifts);
    if (!best || violations.length < best.violations.length) best = { roster, violations };
    if (violations.length === 0) {
      // Keep the lesson that unlocked success for future weeks.
      if (reflections.length > 0) await lessons.save("roster", reflections[reflections.length - 1]);
      return { roster, violations, rounds: round };
    }

    const reflection = await llm.text(
      "You review a failed roster. In at most three sentences, explain the root cause of these violations " +
        "and give a concrete strategy for the next attempt. Do not write a roster.",
      `Violations:\n${violations.map((v) => `${v.rule}: ${v.detail}`).join("\n")}\n` +
        `Earlier reflections:\n${reflections.join("\n") || "none"}`,
    );
    reflections.push(reflection);
    previous = { roster, violations };
  }
  // Out of rounds: return the best attempt and its remaining problems for a human scheduler.
  return { ...best!, rounds: maxRounds };
}
```

इसका उपयोग:

```typescript
declare const llm: Llm;
declare const lessonStore: LessonStore;
declare function loadWeek(ward: string, weekStart: string): Promise<{ nurses: Nurse[]; shifts: ShiftDef[] }>;

const { nurses, shifts } = await loadWeek("ward-4b", "2026-12-14");
const result = await draftRoster(llm, lessonStore, nurses, shifts);

if (result.violations.length === 0) {
  console.log(`Valid roster after ${result.rounds} round(s).`);
} else {
  console.warn(`Best draft still has ${result.violations.length} issue(s); sending to the scheduler for review.`);
  result.violations.forEach((v) => console.warn(` - ${v.rule}: ${v.detail}`));
}
```

एक सामान्य run: round एक विश्राम और charge-nurse नियमों का उल्लंघन करता है; चिंतन कहता है “मैंने रात की shifts अंत में सौंपीं, charge nurses के दिन की shifts पर रखे जाने के बाद; पहले charge nurses को रातों में सौंपें, फिर दिन भरें, विश्राम अंतराल जाँचते हुए”; round दो पास होता है, और वह वाक्य सहेजा जाता है ताकि अगले सप्ताह का पहला मसौदा अधिक समझदारी से शुरू हो। सत्यापक, model नहीं, तय करता है कि “पास” का क्या मतलब है।

## कब उपयोग करें

- ग़लतियाँ model से अधिक विश्वसनीय किसी चीज़ द्वारा पता लगाई जा सकती हैं: परीक्षण, compilers, schema सत्यापक, बाधा जाँचक, या tool त्रुटियाँ।
- पहले प्रयास आमतौर पर निकट होते हैं, और त्रुटियाँ उस प्रकार की हैं जिन्हें एक model नाम दिए जाने पर ठीक कर सकता है।
- समान कार्य दोहराते हैं, इसलिए आज लिखे सबक़ कल पुन: उपयोग किए जा सकते हैं।
- गुणवत्ता latency से अधिक मायने रखती है, और कुछ अतिरिक्त model calls वहनीय हैं।
- आप लंबे कार्यों पर एक [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/) चला रहे हैं और चाहते हैं कि यह एक episode के भीतर विफल परीक्षणों से सीखे।

## कब उपयोग न करें

- आपके पास model के अपने निर्णय के अलावा कोई मूल्यांकन संकेत नहीं, और कार्य तर्क-भारी है। वहाँ आंतरिक आत्म-सुधार अक्सर मदद करने में विफल होता है; प्रयास को एक बेहतर prompt, एक मज़बूत model, या एक वास्तविक जाँचक पर खर्च करें।
- एक नियतात्मक algorithm सीधे एक सही परिणाम उत्पन्न कर सकता है। पैमाने पर एक कठिन scheduling समस्या के लिए, एक बाधा solver एक loop में एक model को हराता है।
- latency तंग है, जैसे संवादात्मक chat turns या autocomplete में।
- output व्यक्तिपरक है और “बेहतर” अपरिभाषित है। reflection loops भटक सकते हैं, अर्थ बदलते हुए शैली चमकाते हुए।
- एक अकेला प्रयास आमतौर पर सही है। इसे सत्यापित करें, और केवल तब चिंतन करें जब सत्यापन विफल हो।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| fine-tuning या मानव समीक्षा के बिना कई त्रुटियाँ ठीक करता है | हर round लागत और latency को गुणा करता है |
| लिखित चिंतन समझाते हैं कि क्या ग़लत हुआ | बाहरी प्रतिक्रिया के बिना, model सही काम को “ठीक” कर सकता है या टूटे काम को स्वीकृत कर सकता है |
| सबक़ बने रह सकते हैं और भविष्य के कार्यों को सुधार सकते हैं | संग्रहीत सबक़ ग़लत हो सकते हैं और बाद के runs को भ्रमित कर सकते हैं |
| किसी भी model और किसी भी जाँचने योग्य कार्य के साथ काम करता है | संशोधन पीछे जा सकते हैं; आपको सबसे अच्छा प्रयास ट्रैक करना होगा |
| उन परीक्षणों और सत्यापकों के साथ स्वाभाविक रूप से जुड़ता है जो आपके पास पहले से हैं | एक अकेली call से सीमित और परीक्षण करना कठिन |

केंद्रीय तनाव दूसरी नज़र के मूल्य और देखने वाली आँखों की गुणवत्ता के बीच है। जब evaluator बाहरी और सटीक होता है, reflection एक मुफ़्त जीत के निकट है: model ठीक सीखता है कि क्या ग़लत है और आमतौर पर इसे ठीक करता है। जब evaluator वही model ख़ुद को grade कर रहा है, loop model के अंधे स्थानों को बढ़ा सकता है और आत्मविश्वासी पुनर्लेखनों पर tokens जला सकता है। loop में सबसे मज़बूत उपलब्ध evaluator रखें, और model आत्म-आलोचना का उपयोग मुख्य रूप से सटीक प्रतिक्रिया को एक उपयोगी योजना में बदलने के लिए करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बाहरी evaluators पसंद करें।** पहले परीक्षण, सत्यापक, type जाँचक, और tool परिणाम; दूसरा एक अलग judge model; अंत में आत्म-आलोचना।
- **चिंतन को पुनर्लेखन से अलग करें।** एक छोटा निदान और रणनीति माँगें, फिर एक नया प्रयास। दोनों एक साथ माँगना उथली आलोचनाएँ उत्पन्न करता है।
- **सबसे अच्छा प्रयास रखें।** evaluator के अंक का उपयोग करके हर संशोधन की तुलना अब तक के सबसे अच्छे से करें, और सबसे अच्छा लौटाएँ, अंतिम नहीं।
- **ठहराव पर रुकें।** अगर एक round के लिए अंक नहीं सुधरता, तो आगे के rounds शायद ही कभी मदद करते हैं।
- **rounds सीमित करें।** तीन या चार सामान्य है। अधिकांश लाभ आमतौर पर पहले संशोधन में आता है।
- **स्थायी सबक़ों को संकलित करें।** केवल वे सबक़ सहेजें जो एक सफलता से पहले आए, पुराने वालों को समाप्त करें, और कभी-कभी उनकी समीक्षा करें। memory में एक ख़राब सबक़ एक bug है जो हर भविष्य के run के साथ ship होता है।
- **चिंतनों को log करें।** वे इसका सबसे पठनीय विवरण हैं कि सिस्टम सोचता है कि यह कैसे विफल हुआ, और prompt सुधारों का एक समृद्ध स्रोत।
- **उत्थान मापें।** एक निश्चित कार्य समूह पर reflection के साथ और बिना सफलता दर और लागत की तुलना करें। अगर उत्थान छोटा है, तो evaluator शायद बहुत कमज़ोर है।

## ज्ञात उपयोग

- रिफ़्लेक्शन (Reflexion) ने परीक्षणों में विफल unit परीक्षणों पर चिंतन करके coding benchmarks पर बड़े लाभ रिपोर्ट किए।
- सेल्फ़-रिफ़ाइन ने आत्म-प्रतिक्रिया का उपयोग करके dialogue प्रतिक्रिया, कोड अनुकूलन, और गणित तर्क जैसे कार्यों में सुधार दिखाए।
- क्रिटिक (CRITIC) आत्म-सुधार को model के अपने निर्णय के बजाय tool प्रतिक्रिया (search engines, code interpreters) में आधारित करता है।
- कोडिंग agents आमतौर पर उत्पन्न करो, परीक्षण चलाओ, विफलताएँ पढ़ो, और संशोधित करो loop चलाते हैं जो evaluator के रूप में एक test suite के साथ reflection है।
- संवैधानिक एआई (Constitutional AI) training data उत्पन्न करने के लिए लिखित सिद्धांतों के विरुद्ध model आत्म-आलोचना और संशोधन का उपयोग करता है।

## संबंधित पैटर्न

- [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/): एक दो-भूमिका workflow जहाँ एक अलग evaluator संशोधनों को चलाता है; reflection agent के अपने निदान और memory पर ज़ोर देता है।
- [LLM-ऐज़-ए-जज](../llm-ऐज़-ए-जज/): evaluator बनाने का एक तरीका जब कोई नियतात्मक जाँच मौजूद न हो।
- [ऑटोनॉमस एजेंट](../ऑटोनॉमस-एजेंट/): reflection अक्सर परीक्षणों के बीच एक agent के अंदर चलता है।
- [ReAct](../react/): हर कार्रवाई से पहले तर्क करता है; reflection एक पूरे प्रयास के बाद तर्क करता है।
- [एजेंट मेमोरी](../एजेंट-मेमोरी/): जहाँ स्थायी सबक़ रहते हैं।
- [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/): उत्तर देने से पहले तर्क, बाद में आलोचना के विपरीत।
- [रिफ़्लेक्शन](../रिफ़्लेक्शन/) (architecture): programs के अपनी संरचना का निरीक्षण करने के बारे में असंबंधित पैटर्न।

## संदर्भ और आगे पढ़ने के लिए

- Noah Shinn, Federico Cassano, Edward Berman, Ashwin Gopinath, Karthik Narasimhan, और Shunyu Yao, “Reflexion: Language Agents with Verbal Reinforcement Learning”, NeurIPS 2023। <https://arxiv.org/abs/2303.11366>
- Aman Madaan और सहयोगी, “Self-Refine: Iterative Refinement with Self-Feedback”, NeurIPS 2023। <https://arxiv.org/abs/2303.17651>
- Jie Huang और सहयोगी, “Large Language Models Cannot Self-Correct Reasoning Yet”, ICLR 2024। <https://arxiv.org/abs/2310.01798>
- Zhibin Gou और सहयोगी, “CRITIC: Large Language Models Can Self-Correct with Tool-Interactive Critiquing”, ICLR 2024। <https://arxiv.org/abs/2305.11738>
- Yuntao Bai और सहयोगी, “Constitutional AI: Harmlessness from AI Feedback”, Anthropic, 2022। <https://arxiv.org/abs/2212.08073>
- Akari Asai और सहयोगी, “Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection”, ICLR 2024। <https://arxiv.org/abs/2310.11511>
- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic, 2024। evaluator-optimizer workflow का वर्णन करता है। <https://www.anthropic.com/research/building-effective-agents>
