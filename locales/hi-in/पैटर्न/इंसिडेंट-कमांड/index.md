---
title: इंसिडेंट कमांड
slug: इंसिडेंट-कमांड
category: devops
kind: pattern
summary: एक गंभीर incident के दौरान, एक व्यक्ति को प्रतिक्रिया के समन्वय का स्पष्ट काम दें, उस काम को हाथों-हाथ सुधार से अलग करें, और अन्य स्पष्ट भूमिकाएँ सौंपें ताकि कई responders एक टीम के रूप में काम करें।
aliases:
  - इंसिडेंट कमांड
  - घटना कमान
  - घटना कमान प्रणाली
  - इंसिडेंट कमांडर
  - घटना प्रबंधन भूमिकाएँ
  - Incident Command
  - Incident Command System
  - Incident Commander
  - Incident Management Roles
tags:
  - incident-management
  - site-reliability-engineering
  - on-call
  - coordination
related:
  - दोषरहित-पोस्टमॉर्टम
  - रनबुक
  - गेम-डे
  - सर्विस-लेवल-ऑब्जेक्टिव
  - गोल्डन-सिग्नल
  - हीरो-डेवलपर
  - एरर-बजट
---
# इंसिडेंट कमांड

## सारांश

Incident Command एक गंभीर incident चलाने के लिए एक हल्की संरचना है। एक व्यक्ति, incident commander, समन्वय करता है: वे प्राथमिकताएँ निर्धारित करते हैं, काम सौंपते हैं, निर्णय लेते हैं, और संचार प्रवाहित रखते हैं, जबकि नामित भूमिकाओं वाले अन्य लोग जाँच करते हैं, ठीक करते हैं, और हितधारकों से बात करते हैं। संरचना आपातकालीन सेवाओं से उधार ली गई है और दो-व्यक्ति page से टीमों में दर्जनों engineers वाले outage तक बढ़ती है।

## अन्य नाम

घटना कमान प्रणाली (Incident Command System, ICS), Incident Commander (IC) मॉडल, घटना प्रबंधन भूमिकाएँ (Incident Management Roles)। SRE साहित्य में इसे अक्सर केवल “incidents का प्रबंधन” के रूप में वर्णित किया जाता है।

## उद्देश्य

नेक इरादे वाले responders की एक भीड़ को एक समन्वित टीम में बदलें, ताकि काम दोहराया न जाए, निर्णय लिए जाएँ, जोखिम भरी कार्रवाइयाँ समानांतर में न ली जाएँ, और हितधारकों को नियमित, सटीक अद्यतन मिलें, यह सब तब जब सबसे गहरे तकनीकी ज्ञान वाले लोग समस्या पर केंद्रित रहें।

## समस्या

02:40 बजे payments API त्रुटियाँ लौटाना शुरू करता है। on-call engineer को page किया जाता है, एक chat channel खोलते हैं, और खोदना शुरू करते हैं। बीस मिनट में channel में तीस लोग हैं। दो engineers स्वतंत्र रूप से अलग सर्विसों को roll back करने का निर्णय लेते हैं। कोई database primary को “देखने के लिए कि क्या यह मदद करता है” restart करता है जबकि कोई और इसके logs पढ़ने के बीच में है। एक निदेशक उसी channel में हर पाँच मिनट में status माँगते हैं, और on-call engineer, जो एक कार्यशील सिद्धांत वाला एकमात्र व्यक्ति है, उत्तर देने के लिए debugging बंद करता है। ग्राहक सहायता को कोई अंदाज़ा नहीं कि callers को क्या बताना है। किसी को याद नहीं कि load balancer पहले किसने जाँचा।

उस channel में हर व्यक्ति सक्षम है और मदद करने की कोशिश कर रहा है। विफलता समन्वय है। स्पष्ट भूमिकाओं के बिना, सबसे वरिष्ठ या सबसे ऊँचा बोलने वाला व्यक्ति नेतृत्व में बह जाता है, अक्सर commands टाइप करते हुए भी, और कोई भी काम अच्छी तरह नहीं करता। जानकारी बिखरी है, निर्णय अंतर्निहित हैं, और outage तकनीकी समस्या की आवश्यकता से लंबा चलता है। बाद में कोई पुनर्निर्माण नहीं कर सकता कि किसने क्या किया, जो एक उपयोगी [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) को बहुत कठिन बनाता है।

## संदर्भ और प्रभावी कारक

- **debugging और समन्वय ध्यान के लिए प्रतिस्पर्धा करते हैं।** logs में सबसे गहरा व्यक्ति status प्रश्नों का उत्तर देने और काम सौंपने के लिए भी सबसे ख़राब व्यक्ति है।
- **अधिक responders का मतलब धीमी पुनर्प्राप्ति हो सकता है।** मुट्ठी भर लोगों के बाद, असंरचित समूह काम दोहराते हैं और एक-दूसरे के रास्ते में आते हैं। प्रभावी [span of control](https://en.wikipedia.org/wiki/Span_of_control) सीमित है।
- **हितधारकों को जानकारी चाहिए।** कार्यकारी, सहायता, और ग्राहक अद्यतन चाहते हैं, और अगर उन्हें वे एक समय-सारणी पर नहीं मिलते तो वे पूछने के लिए responders को बाधित करेंगे।
- **एक incident के दौरान बदलाव जोखिम भरे हैं।** दो एक साथ शमन परस्पर क्रिया कर सकते हैं, और कोई नहीं बता सकता कि किसने मदद की।
- **incidents आकार में भिन्न होते हैं।** बहुत भारी संरचना छोटे incidents के लिए छोड़ दी जाएगी; बहुत हल्की बड़े वालों में ढह जाएगी।
- **लोग थक जाते हैं।** लंबे incidents को handoffs चाहिए, और handoffs context खोते हैं जब तक संरचना इसे संरक्षित न करे।

## समाधान

प्रसिद्ध भूमिकाओं का एक छोटा समूह और एक सरल protocol अपनाएँ, जो [Incident Command System](https://en.wikipedia.org/wiki/Incident_Command_System) से व्युत्पन्न है जिसे संयुक्त राज्य अमेरिका में 1970 के दशक से अग्निशामकों और आपातकालीन प्रबंधकों द्वारा उपयोग किया गया और बाद में FEMA (Federal Emergency Management Agency) द्वारा इसकी National Incident Management System के हिस्से के रूप में मानकीकृत किया गया।

प्रतिभागी हैं:

- **Incident Commander (IC)**: incident का स्वामी है। वे इसे घोषित करते हैं, गंभीरता निर्धारित करते हैं, भूमिकाएँ सौंपते हैं, तय करते हैं कि आगे क्या आज़माना है, जोखिम भरी कार्रवाइयाँ अनुमोदित करते हैं, और तय करते हैं कि यह कब समाप्त है। निर्णायक रूप से, IC debug नहीं करते या commands टाइप नहीं करते; अगर उन्हें करना पड़े, तो वे पहले कमान सौंपते हैं।
- **Operations lead (या विषय विशेषज्ञ)**: वे लोग जो वास्तव में जाँच और शमन कर रहे हैं। बड़े incidents में एक operations lead कई workstreams का समन्वय करता है ताकि IC दस से नहीं, एक व्यक्ति से बात करे।
- **Communications lead**: एक निश्चित लय पर आंतरिक अद्यतन, status page posts, और सहायता को messages लिखता है, ताकि हितधारक सीधे responders से पूछना बंद करें।
- **Scribe**: अवलोकनों, निर्णयों, और कार्रवाइयों का एक timestamped log रखता है। यह postmortem के लिए समयरेखा बनता है।
- **Liaison** (वैकल्पिक, बड़े incidents के लिए): अन्य टीमों, vendors, या ग्राहकों के साथ समन्वय करता है।

protocol उतना ही छोटा है:

1. **जल्दी घोषित करें।** कोई भी एक incident घोषित कर सकता है; इसे घटाना सस्ता है और देर से शुरू करना महँगा।
2. **IC का नाम ज़ोर से लें।** channel में “मैं incident commander हूँ” अस्पष्टता हटाता है।
3. **भूमिकाएँ स्पष्ट रूप से सौंपें।** प्रति भूमिका एक व्यक्ति; छोटे incidents में एक व्यक्ति कई रख सकता है, लेकिन IC भूमिका कभी हाथों-हाथ debugging के साथ नहीं जोड़ी जाती।
4. **स्पष्ट, बंद-loop संचार उपयोग करें।** IC एक समय सीमा के साथ एक नामित व्यक्ति को एक कार्य सौंपता है, और वह व्यक्ति पुष्टि करता है और वापस रिपोर्ट करता है।
5. **पहले शमन करें।** पूरा कारण खोजने से पहले सेवा बहाल करें; सुबह 3 बजे rollbacks और failovers सुंदर सुधारों को हराते हैं।
6. **औपचारिक रूप से सौंपें।** जब IC बदलता है, जाने वाला IC स्थिति का सारांश देता है, और नया IC घोषणा करता है कि उनके पास कमान है।
7. **जानबूझकर बंद करें।** IC incident को हल घोषित करता है और postmortem शुरू करता है।

## संरचना

```mermaid
flowchart TB
    IC[Incident Commander] --> OPS[Operations lead]
    IC --> COMMS[Communications lead]
    IC --> SCRIBE[Scribe]
    IC --> LIAISON[Liaison]
    OPS --> SME1[Database engineer]
    OPS --> SME2[Payments engineer]
    OPS --> SME3[Network engineer]
    COMMS --> STATUS[Status page and support]
    COMMS --> EXEC[Leadership updates]
```

वृक्ष एक संचार संरचना है, एक org chart नहीं। call में शामिल होने वाला एक निदेशक एक हितधारक है, जिसकी सेवा communications lead करता है, commander नहीं। विषय विशेषज्ञ निष्कर्ष operations lead को रिपोर्ट करते हैं, जो IC के लिए सारांश देता है। scribe सब कुछ सुनता है और लिखता है। छोटे incidents वृक्ष को संकुचित करते हैं: IC अद्यतन भी लिखता है, और एक या दो engineers operations करते हैं। बड़े incidents operations के तहत workstreams जोड़कर इसका विस्तार करते हैं, हर एक अपने lead के साथ।

## उदाहरण

incident tooling आमतौर पर एक chat bot या एक छोटी सर्विस में रहता है। यह TypeScript मुख्य नियमों को मॉडल करता है: एक commander, स्पष्ट भूमिका असाइनमेंट, हर कार्रवाई से खिलाया एक scribe log, जब एक status अद्यतन अतिदेय हो तो एक अनुस्मारक, और औपचारिक handoff।

```typescript
type Role = "commander" | "operations" | "communications" | "scribe" | "liaison";
type Severity = "SEV1" | "SEV2" | "SEV3";
type Phase = "investigating" | "mitigated" | "resolved";

interface LogEntry {
  at: Date;
  by: string;
  kind: "declared" | "role" | "decision" | "action" | "update" | "handoff" | "phase";
  text: string;
}

export class IncidentError extends Error {}

export class Incident {
  private readonly roles = new Map<Role, string>();
  private readonly log: LogEntry[] = [];
  private phase: Phase = "investigating";
  private lastUpdateAt: Date;

  constructor(
    readonly id: string,
    readonly title: string,
    private severity: Severity,
    declaredBy: string,
    private readonly updateEveryMinutes: Record<Severity, number> = { SEV1: 15, SEV2: 30, SEV3: 60 },
    private readonly now: () => Date = () => new Date(),
  ) {
    this.roles.set("commander", declaredBy);
    this.lastUpdateAt = this.now();
    this.record(declaredBy, "declared", `${severity} declared: ${title}. ${declaredBy} has command.`);
  }

  get commander(): string {
    return this.roles.get("commander")!;
  }

  assign(by: string, role: Exclude<Role, "commander">, person: string): void {
    this.requireCommander(by);
    if (person === this.commander) {
      throw new IncidentError("The commander coordinates; assign hands-on roles to someone else.");
    }
    this.roles.set(role, person);
    this.record(by, "role", `${person} is ${role} lead.`);
  }

  handOff(by: string, to: string, summary: string): void {
    this.requireCommander(by);
    this.record(by, "handoff", `Handing command to ${to}. State: ${summary}`);
    for (const [role, person] of this.roles) if (person === to && role !== "commander") this.roles.delete(role);
    this.roles.set("commander", to);
    this.record(to, "handoff", `${to} has command.`);
  }

  decide(by: string, decision: string): void {
    this.requireCommander(by);
    this.record(by, "decision", decision);
  }

  act(by: string, action: string): void {
    this.record(by, "action", action);
  }

  postUpdate(by: string, text: string): void {
    const allowed = [this.commander, this.roles.get("communications")];
    if (!allowed.includes(by)) throw new IncidentError("Updates go through the communications lead or commander.");
    this.lastUpdateAt = this.now();
    this.record(by, "update", text);
  }

  setPhase(by: string, phase: Phase): void {
    this.requireCommander(by);
    this.phase = phase;
    this.record(by, "phase", `Incident is now ${phase}.`);
  }

  setSeverity(by: string, severity: Severity): void {
    this.requireCommander(by);
    this.severity = severity;
    this.record(by, "decision", `Severity changed to ${severity}.`);
  }

  updateOverdueByMinutes(): number {
    if (this.phase === "resolved") return 0;
    const elapsed = (this.now().getTime() - this.lastUpdateAt.getTime()) / 60_000;
    return Math.max(0, Math.floor(elapsed - this.updateEveryMinutes[this.severity]));
  }

  timeline(): readonly LogEntry[] {
    return this.log;
  }

  private requireCommander(by: string): void {
    if (by !== this.commander) throw new IncidentError(`Only the commander (${this.commander}) can do that.`);
  }

  private record(by: string, kind: LogEntry["kind"], text: string): void {
    this.log.push({ at: this.now(), by, kind, text });
  }
}

// Usage: a payments outage in the small hours
let clock = new Date("2026-05-02T02:40:00Z");
const tick = (minutes: number) => (clock = new Date(clock.getTime() + minutes * 60_000));

const incident = new Incident("INC-3107", "Payments API 5xx errors", "SEV1", "amara", undefined, () => clock);
incident.assign("amara", "operations", "jonas");
incident.assign("amara", "communications", "li");
incident.assign("amara", "scribe", "priya");

incident.act("jonas", "Error rate began at 02:31, same minute as deploy payments-api v412.");
incident.decide("amara", "Roll back payments-api to v411. No other changes until the rollback completes.");
tick(9);
incident.postUpdate("li", "Investigating elevated payment failures. Next update by 03:05.");
tick(12);
incident.act("jonas", "Rollback complete; error rate back under 0.1%.");
incident.setPhase("amara", "mitigated");

tick(20);
if (incident.updateOverdueByMinutes() > 0) console.log("Reminder: stakeholder update is overdue.");

incident.handOff("amara", "sam", "Mitigated by rollback of v412; root cause unknown; monitoring for 30 minutes.");
incident.setPhase("sam", "resolved");
console.table(incident.timeline());
```

class उन आदतों को लागू करता है जो सबसे ज़्यादा मायने रखती हैं: केवल commander निर्णय लेता है और चरण बदलता है, commander को एक हाथों-हाथ भूमिका भी नहीं सौंपी जा सकती, हितधारक अद्यतन गंभीरता पर निर्भर एक लय पर एक channel से जाते हैं, और handoff स्पष्ट और logged है। सब कुछ एक समयरेखा में आता है जिसे scribe और postmortem लेखक सीधे उपयोग कर सकते हैं।

## कब उपयोग करें

- ग्राहक प्रभाव वाला कोई भी incident जिसे एक से अधिक responder चाहिए।
- टीम सीमाओं को पार करने वाले incidents, जहाँ किसी के पास स्वाभाविक रूप से सभी शामिल लोगों पर अधिकार नहीं।
- लंबे incidents जिन्हें shift handoffs चाहिए होंगे।
- सुरक्षा incidents और डेटा हानि घटनाएँ, जहाँ निर्णय कानूनी या नियामक भार रखते हैं और दर्ज होने चाहिए।
- एक बड़े migration या एक [गेम डे](../गेम-डे/) जैसी नियोजित उच्च-जोखिम घटनाएँ, ऐसे चलाई जाती हैं जैसे वे incidents हों ताकि भूमिकाओं का अभ्यास हो।

## कब उपयोग न करें

- एक अकेला alert जिसे एक engineer एक [रनबुक](../रनबुक/) का पालन करके मिनटों में हल कर सकता है; औपचारिक भूमिकाएँ बिना लाभ के समारोह जोड़ती हैं।
- धीरे-धीरे प्रदर्शन गिरावट जैसी धीमी-जलने वाली समस्याएँ जो साधारण प्राथमिकता वाले काम के रूप में बेहतर संभाली जाती हैं।
- एक स्थायी प्रबंधन संरचना के रूप में। कमान अधिकार incident तक रहता है और इसके बंद होने पर समाप्त होता है।
- जब किसी को प्रशिक्षित नहीं किया गया। दबाव में एक अप्रशिक्षित IC अक्सर debugging पर लौटता है; पहले अभ्यास करें, यहाँ तक कि tabletop अभ्यासों के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक स्पष्ट निर्णयकर्ता परस्पर विरोधी कार्रवाइयों को रोकता है। | एक वरिष्ठ या अच्छी तरह प्रशिक्षित व्यक्ति को हाथों-हाथ काम से दूर ले जाता है। |
| responders ध्यान केंद्रित कर सकते हैं क्योंकि हितधारकों की सेवा एक समर्पित भूमिका करती है। | दृश्य प्रक्रिया जोड़ता है जो छोटे incidents के लिए नौकरशाही लग सकती है। |
| अराजकता जोड़ने के बजाय परतें जोड़कर बढ़ता है। | वास्तविक तनाव में काम करने के लिए प्रशिक्षण और अभ्यास चाहिए। |
| एक दुष्प्रभाव के रूप में postmortem के लिए एक सटीक समयरेखा उत्पन्न करता है। | एक ख़राब IC हर कार्रवाई को अनुमोदन पर रोककर प्रतिक्रिया धीमी कर सकता है। |
| औपचारिक handoffs लंबे incidents को सहनीय बनाते हैं। | incidents के दौरान अधिकार सामान्य टीम पदानुक्रम से टकरा सकता है। |

केंद्रीय तनाव विशेषज्ञता और समन्वय के बीच है। आपका सबसे अच्छा engineer अक्सर वह है जो सबसे ज़्यादा नेतृत्व करना चाहता है और जिसकी आपको keyboard पर सबसे ज़्यादा ज़रूरत है। Incident Command समन्वय को एक अलग, सम्मानित कौशल बनाकर इसे हल करता है: IC को सबसे वरिष्ठ व्यक्ति या सबसे गहरा विशेषज्ञ होने की ज़रूरत नहीं, केवल वह व्यक्ति जो चित्र रखता है। पैटर्न अपनाने वाली टीमें आमतौर पर पाती हैं कि एक शांत, अभ्यस्त IC किसी भी अकेले विशेषज्ञ से अधिक incidents को छोटा करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रशिक्षित ICs का एक rotation रखें**, engineering on-call rotation से अलग या उसके ऊपर परतदार, ताकि बड़े incidents के लिए एक commander हमेशा उपलब्ध हो।
- **गंभीरता स्तर परिभाषित करें** ग्राहक प्रभाव या एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) से जुड़े ठोस मानदंडों के साथ, और अद्यतन लय और आवश्यक भूमिकाओं को गंभीरता से जोड़ें।
- **प्रति incident एक incident channel और एक call उपयोग करें।** पार्श्व बातचीत threads में या operations lead के स्वामित्व वाले अलग workstream channels में जाती है।
- **जोखिम भरी कार्रवाइयों से पहले “क्या कोई प्रबल आपत्तियाँ हैं?” पूछें।** यह एक बहस खोले बिना चिंताओं को सामने लाने का एक तेज़ तरीका है।
- **भूमिका checklists प्रकाशित करें** ताकि एक नया सौंपा scribe या communications lead ठीक जाने कि क्या करना है।
- **प्रतिवर्ती शमन पसंद करें**: rollbacks, feature flags, failover। हर एक को एक timestamp के साथ दर्ज करें ताकि इसके प्रभाव का मूल्यांकन हो सके।
- **एक साझा dashboard पर [गोल्डन सिग्नल](../गोल्डन-सिग्नल/) देखें** ताकि हर कोई एक ही डेटा से तर्क करे।
- **अभ्यास करें।** स्पष्ट भूमिकाओं के साथ tabletop अभ्यास और game days चलाएँ; किसी के IC होने का पहला समय सुबह 3 बजे नहीं होना चाहिए।

## ज्ञात उपयोग

- इंसिडेंट कमांड सिस्टम, 1970 के दशक में कैलिफ़ोर्निया की जंगल की आग के बाद विकसित, संयुक्त राज्य अमेरिका में आपातकालीन प्रतिक्रिया का मानक है और IS-100 जैसे FEMA पाठ्यक्रमों के ज़रिए पढ़ाया जाता है।
- गूगल का SRE संगठन *Site Reliability Engineering*, अध्याय 14 में incident commander, operations, communications, और planning भूमिकाओं के साथ एक incident command संरचना का वर्णन करता है।
- पेजरड्यूटी अपनी incident प्रतिक्रिया प्रक्रिया, incident commander, scribe, और विषय विशेषज्ञ भूमिकाओं सहित, एक खुले मार्गदर्शक के रूप में प्रकाशित करता है।
- एटलासियन की Incident Management Handbook एक समान भूमिका संरचना का वर्णन करती है।

## संबंधित पैटर्न

- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): उसके बाद का सीखना; scribe का log इसकी समयरेखा बनता है।
- [रनबुक](../रनबुक/): responders को ज्ञात प्रक्रियाएँ देता है ताकि IC आत्मविश्वास से सौंप सके।
- [गेम डे](../गेम-डे/): incidents का पूर्वाभ्यास करता है, कमान भूमिकाओं सहित।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): उस उपयोगकर्ता प्रभाव को परिभाषित करता है जो गंभीरता निर्धारित करता है।
- [एरर बजट](../एरर-बजट/): शमन के दौरान और बाद में कितना जोखिम स्वीकार्य है यह तय करने में मदद करता है।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): सर्विस स्वास्थ्य का साझा दृश्य जिसे responders incident के दौरान देखते हैं।
- [हीरो डेवलपर](../हीरो-डेवलपर/): वह anti-pattern जिसे यह बदलता है, जहाँ एक व्यक्ति अकेले समन्वय और सुधार दोनों करता है।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 14, “Managing Incidents”। <https://sre.google/sre-book/managing-incidents/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय 9, “Incident Response”। <https://sre.google/workbook/incident-response/>
- PagerDuty, “Incident Response” दस्तावेज़ीकरण, “Different Roles” सहित। <https://docs.pagerduty.com/ops-guides/incident-response-guide/different-roles>
- FEMA, “IS-100.c: Introduction to the Incident Command System”, Emergency Management Institute। <https://training.fema.gov/programs/independent-study/courseoverview.aspx?code=IS-100.c&lang=en>
- Atlassian, Incident Management Handbook। <https://www.atlassian.com/incident-management/handbook>
- Wikipedia, “Incident Command System”। <https://en.wikipedia.org/wiki/Incident_Command_System>
- Jesse Robbins, Kripa Krishnan, John Allspaw, और Tom Limoncelli, “Resilience Engineering: Learning to Embrace Failure”, ACM Queue, खंड 10, अंक 9, 2012। <https://queue.acm.org/detail.cfm?id=2371297>
