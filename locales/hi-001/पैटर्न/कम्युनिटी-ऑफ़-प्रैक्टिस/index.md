---
title: कम्युनिटी ऑफ़ प्रैक्टिस
slug: कम्युनिटी-ऑफ़-प्रैक्टिस
category: organizational
kind: pattern
summary: एक शिल्प साझा करने वाले लोगों का एक स्वैच्छिक, cross-team समूह एक-दूसरे से सीखने और उन साझा प्रथाओं को बढ़ाने के लिए नियमित रूप से मिलता है जिनका कोई एक टीम स्वामी नहीं।
aliases:
  - अभ्यास समुदाय
  - सीओपी
  - गिल्ड
  - चैप्टर
  - Community of Practice
  - CoP
  - Guild
  - Chapter
tags:
  - knowledge-sharing
  - team-structure
  - learning
  - engineering-culture
related:
  - एनेबलिंग-टीम
  - इनर-सोर्स
  - गोल्डन-पाथ
  - स्ट्रीम-अलाइन्ड-टीम
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
  - रेट्रोस्पेक्टिव
  - प्लेटफ़ॉर्म-टीम
---
# कम्युनिटी ऑफ़ प्रैक्टिस

## सारांश

एक community of practice विभिन्न टीमों के लोगों का एक समूह है जो एक शिल्प साझा करते हैं, जैसे frontend engineering, परीक्षण, या database operations, और जो एक साथ इसमें बेहतर होने के लिए नियमित रूप से मिलते हैं। इसका कोई वितरण backlog और कोई reporting line नहीं। इसका output साझा ज्ञान है: उत्तरित प्रश्न, सहमत परिपाटियाँ, पुन: प्रयोज्य उदाहरण, और लोग जो जानते हैं कि किससे पूछना है।

## अन्य नाम

सीओपी (CoP)। Spotify के engineering model ने एक कंपनी-व्यापी, खुली-सदस्यता समुदाय के लिए “guild” और कंपनी के एक क्षेत्र के अंदर एक ही कौशल वाले लोगों के एक छोटे समूह के लिए “chapter” को लोकप्रिय बनाया। कुछ संगठन “practice”, “circle”, या “interest group” कहते हैं।

## उद्देश्य

विभिन्न टीमों में एक ही प्रकार का काम करने वाले लोगों को जोड़ें ताकि ज्ञान संगठन में बगल में बहे, प्रथाएँ वहाँ अभिसरित हों जहाँ अभिसरण मदद करता है, और किसी को एक हल हुई समस्या अकेले हल न करनी पड़े।

## समस्या

ग्राहक यात्राओं के इर्द-गिर्द संगठित बारह product टीमों वाली एक कंपनी की कल्पना करें: search, checkout, accounts, fulfillment, इत्यादि। हर टीम cross-functional है और अपनी सर्विसों की end to end स्वामी है, जो ठीक वही है जो आप वितरण गति के लिए चाहते हैं। हर टीम में एक या दो लोग हैं जो accessibility की गहरी परवाह करते हैं, और कोई और नहीं।

एक वर्ष में, checkout टीम सीखती है कि अपने भुगतान form को screen readers के साथ कैसे काम कराया जाए, कठिन तरीके से, एक ग्राहक शिकायत के बाद। तीन महीने बाद accounts टीम अपने sign-up form के साथ वही समस्या पाती है और वही सुधार फिर से खोजने में दो sprints बिताती है। इस बीच search टीम accessibility के लिए एक अलग परीक्षण उपकरण अपनाती है, fulfillment टीम अपने lint नियम लिखती है, और कोई नहीं जानता कि चार टीमों ने हर एक ने एक आधा-अधूरा color-contrast checker बनाया है। जब accounts टीम का अकेला accessibility-विचार वाला engineer जाता है, ज्ञान उनके साथ चला जाता है।

यहाँ कुछ भी सामान्य अर्थ में प्रबंधन विफलता नहीं है। टीमें मूल्य धाराओं से संरेखित हैं, जैसा उन्हें होना चाहिए, और वह संरेखण ऊर्ध्वाधर रेखाओं को मज़बूत और क्षैतिज रेखाओं को कमज़ोर बनाता है। एक शिल्प के बारे में ज्ञान टीमों में बिखरे व्यक्तिगत दिमाग़ों में रहता है। इसका अधिकांश [tacit knowledge](https://en.wikipedia.org/wiki/Tacit_knowledge) है जो कभी एक wiki में नहीं पहुँचता: कौन सा उपकरण वास्तव में काम करता है, कौन सा दृष्टिकोण अच्छा दिखा और विफल हुआ, एक code review में “अच्छा” कैसा दिखता है। आपको उन बिखरे लोगों के लिए एक-दूसरे को खोजने और कंपनी को फिर से कौशलों के इर्द-गिर्द पुनर्गठित किए बिना एक साथ सीखते रहने का एक तरीका चाहिए।

## संदर्भ और प्रभावी कारक

- **टीमें प्रवाह के लिए संगठित हैं, शिल्प के लिए नहीं।** एक [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/) जानबूझकर कौशल मिलाती है, इसलिए विशेषज्ञ अपने साथियों से अलग हो जाते हैं।
- **ज्ञान ज़्यादातर मौन है।** दस्तावेज़ीकरण निष्कर्ष पकड़ता है, निर्णय नहीं। निर्णय बातचीत, जोड़ी बनाने, और दूसरों को काम करते देखने से फैलता है।
- **स्वायत्तता और संगति विपरीत दिशाओं में खींचती हैं।** टीमें अपने उपकरण चुनना चाहती हैं; संगठन onboarding, सुरक्षा समीक्षा, और रखरखाव में हर भिन्न विकल्प के लिए भुगतान करता है।
- **समय दुर्लभ है।** एक समुदाय बैठक में हर घंटा टीम के roadmap पर न बिताया एक घंटा है, और product managers नोटिस करते हैं।
- **आदेश भागीदारी को मारते हैं।** लोग एक समुदाय के साथ इसलिए जुड़ते हैं क्योंकि यह उनकी मदद करता है, इसलिए नहीं कि एक manager ने इसे उनके calendar पर रखा।
- **विशेषज्ञता असमान है।** नवागंतुकों को विशेषज्ञों से सीखने का एक सुरक्षित तरीका चाहिए; विशेषज्ञों को आते रहने का एक कारण चाहिए।

## समाधान

अभ्यास के एक साझा क्षेत्र के इर्द-गिर्द एक स्थायी, स्वैच्छिक समूह बनाएँ जो टीम सीमाओं को काटता है, और इसे जीवित रहने के लिए बस पर्याप्त संरचना और समर्थन दें।

Etienne Wenger तीन तत्वों का वर्णन करते हैं जिनकी हर community of practice को ज़रूरत है, और वे एक उपयोगी checklist हैं:

- **क्षेत्र (Domain)**: योग्यता का साझा क्षेत्र जो सदस्यता परिभाषित करता है, उदाहरण के लिए “सुलभ web interfaces बनाना” या “production में PostgreSQL चलाना”। एक तीक्ष्ण क्षेत्र समुदाय को केंद्रित रखता है; एक अस्पष्ट (“engineering उत्कृष्टता”) एक सामान्य-रुचि क्लब में भटक जाता है।
- **समुदाय (Community)**: संबंध जो लोगों को भोले प्रश्न पूछने और विफलताएँ साझा करने को तैयार बनाते हैं। यह नियमित परस्पर क्रिया से बनता है, एक mailing list से नहीं।
- **अभ्यास (Practice)**: साझा भंडार जो समुदाय समय के साथ विकसित करता है: पैटर्न, उपकरण, checklists, कहानियाँ, कोड उदाहरण, और एक शब्दावली।

प्रतिभागी हैं:

- **सदस्य**: कई टीमों के अभ्यासकर्ता। अधिकांश किनारों पर भाग लेते हैं, पढ़ते हुए और कभी-कभी पूछते हुए। Lave और Wenger ने इसे [legitimate peripheral participation](https://en.wikipedia.org/wiki/Legitimate_peripheral_participation) कहा, और यह एक सुविधा है: परिधि वह है जिससे नवागंतुक सीखते हैं और समुदाय हर टीम तक पहुँचता है।
- **मुख्य समूह**: मुट्ठी भर सक्रिय सदस्य जो sessions चलाते हैं, साझा सामग्री संकलित करते हैं, और नोटिस करते हैं कि समुदाय को आगे क्या चाहिए।
- **समन्वयक**: एक या दो लोग, अक्सर घूमते हुए, जो लय चलाते रहते हैं: कमरा book करें, विषय इकट्ठा करें, वक्ताओं को धक्का दें। भूमिका सुविधा है, अधिकार नहीं।
- **प्रायोजक**: एक नेता जो समय की रक्षा करता है (उदाहरण के लिए, प्रति सक्रिय सदस्य प्रति माह कुछ घंटे), कभी-कभार workshop को वित्तपोषित करता है, और एजेंडा निर्देशित करने के प्रलोभन का विरोध करता है।
- **साझा artifacts**: एक chat channel, उदाहरणों या मार्गदर्शन की एक repository, एक recording संग्रह, और कभी-कभी उन परिपाटियों के लिए [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) का एक समूह जिनकी अनुशंसा पर समुदाय सहमत हुआ है।

समुदाय वितरण का स्वामी नहीं है और एक gate नहीं बनना चाहिए। यह अनुशंसा करता है; टीमें तय करती हैं। जब एक अनुशंसा कुछ ऐसी चीज़ में परिपक्व होती है जिस पर कई टीमें निर्भर हैं, यह स्नातक होती है: एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) द्वारा बनाए रखे एक [गोल्डन पाथ](../गोल्डन-पाथ/) में, [इनर सोर्स](../इनर-सोर्स/) के ज़रिए बनाए रखी एक साझा library में, या एक प्रस्ताव में जो एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) से गुज़रता है।

## संरचना

```mermaid
flowchart LR
    subgraph Teams["Stream-aligned teams"]
        A["Search team"]
        B["Checkout team"]
        C["Accounts team"]
    end
    A -- "member" --> CoP
    B -- "member" --> CoP
    C -- "member" --> CoP
    CoP["Community of practice\n(core group + coordinator)"] --> Art["Shared artifacts:\nguides, examples, recordings"]
    Art -- "adopted voluntarily" --> Teams
    Sponsor["Sponsor"] -. "protected time, budget" .-> CoP
    Art -- "mature practice graduates" --> GP["Golden path / shared library"]
```

सदस्य एक वितरण टीम में अपना घर रखते हैं और समुदाय से भी संबंधित हैं। समुदाय का काम artifacts में बदलता है जिन्हें टीमें उपयोगी पाने पर खींचती हैं। प्रायोजक बिना चलाए समय और मामूली budget प्रदान करता है। जब एक प्रथा व्यापक रूप से निर्भर हो जाती है, स्वामित्व समुदाय से बाहर एक ऐसी टीम में जाता है जो इसे ठीक से बनाए रख सके।

## उदाहरण

communities of practice सामाजिक संरचनाएँ हैं, इसलिए उनका समर्थन करने वाला कोड मामूली है। फिर भी, थोड़ा tooling एक समन्वयक को दो व्यावहारिक प्रश्नों का उत्तर देने में मदद करता है: क्या समुदाय वास्तव में हर टीम तक पहुँच रहा है, और लोग किन विषयों के बारे में पूछ रहे हैं? नीचे का TypeScript एक समुदाय के सदस्यों और गतिविधि को model करता है, पहुँच और भागीदारी स्वास्थ्य की गणना करता है, और समुदाय के chat channel से काटे गए प्रश्नों से एक session एजेंडा बनाता है।

```typescript
type ParticipationLevel = "core" | "active" | "peripheral";

interface Member {
  id: string;
  name: string;
  team: string;
}

interface ActivityEvent {
  memberId: string;
  kind: "attended" | "presented" | "asked" | "answered" | "contributed-guide";
  at: Date;
}

interface Question {
  id: string;
  askedBy: string;
  text: string;
  votes: number;
  answered: boolean;
  askedAt: Date;
}

interface CommunityHealth {
  teamsReached: number;
  teamsWithoutMembers: string[];
  levels: Record<ParticipationLevel, number>;
  busFactor: number; // core members who would have to leave before the community stalls
}

export class Community {
  private readonly members = new Map<string, Member>();
  private readonly events: ActivityEvent[] = [];
  private readonly questions: Question[] = [];

  constructor(
    public readonly domain: string,
    private readonly allTeams: readonly string[],
    private readonly now: () => Date = () => new Date(),
  ) {}

  join(member: Member): void {
    this.members.set(member.id, member);
  }

  record(event: ActivityEvent): void {
    if (!this.members.has(event.memberId)) throw new Error(`Unknown member ${event.memberId}`);
    this.events.push(event);
  }

  ask(question: Omit<Question, "votes" | "answered">): void {
    this.questions.push({ ...question, votes: 0, answered: false });
  }

  upvote(questionId: string): void {
    const q = this.questions.find((x) => x.id === questionId);
    if (q) q.votes++;
  }

  levelOf(memberId: string, windowDays = 90): ParticipationLevel {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const recent = this.events.filter((e) => e.memberId === memberId && e.at.getTime() >= since);
    const leads = recent.filter((e) => e.kind === "presented" || e.kind === "contributed-guide").length;
    if (leads >= 2) return "core";
    if (recent.length >= 3) return "active";
    return "peripheral"; // still a legitimate, valuable way to belong
  }

  health(): CommunityHealth {
    const levels: Record<ParticipationLevel, number> = { core: 0, active: 0, peripheral: 0 };
    const teams = new Set<string>();
    for (const m of this.members.values()) {
      levels[this.levelOf(m.id)]++;
      teams.add(m.team);
    }
    return {
      teamsReached: teams.size,
      teamsWithoutMembers: this.allTeams.filter((t) => !teams.has(t)),
      levels,
      busFactor: levels.core,
    };
  }

  // Most-wanted open questions first; older questions break ties so nothing starves.
  nextAgenda(slots: number): Question[] {
    return this.questions
      .filter((q) => !q.answered)
      .sort((a, b) => b.votes - a.votes || a.askedAt.getTime() - b.askedAt.getTime())
      .slice(0, slots);
  }

  // Rotate facilitation among core and active members to spread the load.
  nextFacilitator(previous: readonly string[]): Member | undefined {
    const eligible = [...this.members.values()].filter((m) => this.levelOf(m.id) !== "peripheral");
    const recentlyServed = new Set(previous.slice(-eligible.length + 1));
    return eligible.find((m) => !recentlyServed.has(m.id)) ?? eligible[0];
  }
}
```

यहाँ एक समन्वयक मासिक accessibility session की तैयारी कर रहा है।

```typescript
const a11y = new Community("Accessible web interfaces", [
  "search", "checkout", "accounts", "fulfillment", "returns", "loyalty",
]);

a11y.join({ id: "u1", name: "Priya", team: "checkout" });
a11y.join({ id: "u2", name: "Marcus", team: "accounts" });
a11y.join({ id: "u3", name: "Lena", team: "search" });
a11y.join({ id: "u4", name: "Tomás", team: "fulfillment" });

const day = (d: number) => new Date(Date.UTC(2026, 10, d));
a11y.record({ memberId: "u1", kind: "presented", at: day(3) });
a11y.record({ memberId: "u1", kind: "contributed-guide", at: day(10) });
a11y.record({ memberId: "u2", kind: "asked", at: day(4) });
a11y.record({ memberId: "u2", kind: "attended", at: day(3) });
a11y.record({ memberId: "u2", kind: "answered", at: day(12) });

a11y.ask({ id: "q1", askedBy: "u2", text: "How do we test focus order in modal dialogs?", askedAt: day(5) });
a11y.ask({ id: "q2", askedBy: "u3", text: "Which contrast checker should we standardize on?", askedAt: day(6) });
a11y.upvote("q2");
a11y.upvote("q2");
a11y.upvote("q1");

const health = a11y.health();
console.log(`Reaching ${health.teamsReached} of 6 teams; missing: ${health.teamsWithoutMembers.join(", ")}`);
console.log(`Core members: ${health.busFactor}`); // 1 means the community depends on Priya alone

for (const q of a11y.nextAgenda(2)) console.log(`Agenda: ${q.text} (${q.votes} votes)`);
console.log(`Facilitator: ${a11y.nextFacilitator(["u1"])?.name ?? "nobody yet"}`);
```

रोचक output एजेंडा नहीं; यह स्वास्थ्य report है। दो टीमों के कोई सदस्य नहीं, जो समन्वयक को बताता है कि कहाँ संपर्क करना है। एक का [bus factor](https://en.wikipedia.org/wiki/Bus_factor) कहता है कि समुदाय वास्तव में एक उत्साही व्यक्ति है, जो communities of practice के मरने का सबसे सामान्य तरीका है। इन संख्याओं को बातचीत शुरू करने वाला मानें, कभी लक्ष्य नहीं: “दी गई प्रस्तुतियों” के लिए लोगों को पुरस्कृत करना प्रस्तुतियाँ उत्पन्न करेगा, सीखना नहीं।

## कब उपयोग करें

- एक ही कौशल कई टीमों में पतला फैला है, इसलिए विशेषज्ञों के पास अपनी टीम में साथी नहीं।
- आप एक ही समस्या को विभिन्न टीमों में कई बार हल होते, या एक ही काम के लिए कई भिन्न उपकरण अपनाए जाते देखते रहते हैं।
- एक शिल्प में onboarding (उदाहरण के लिए, विश्वसनीय end-to-end परीक्षण लिखना) धीमा है क्योंकि जानकारी अप्रलेखित और बिखरी है।
- आप चाहते हैं कि संगति एक केंद्रीय आदेश के बजाय अभ्यासकर्ताओं के समझौते से उभरे।
- एक नई technology आ रही है (एक नई भाषा, एक नई cloud सर्विस, एक नई सुरक्षा आवश्यकता) और टीमों में शुरुआती अपनाने वालों को जो सीखते हैं उसे एकत्रित करना चाहिए।

## कब उपयोग न करें

- जब काम को समर्पित क्षमता और जवाबदेही चाहिए: अगर टीमों को एक क्षमता अपनाने के लिए निरंतर, हाथों-हाथ मदद चाहिए, तो स्वयंसेवकों के समय खोजने की आशा के बजाय एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) को वित्तपोषित करें।
- जब आपको एक तारीख़ तक एक निर्णय चाहिए। समुदाय अनुशंसा करते हैं; वे समय-सीमाओं में कमज़ोर हैं। एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) या एक स्पष्ट स्वामी उपयोग करें।
- जब “क्षेत्र” वास्तव में एक साझा घटक है जिसे रखरखाव चाहिए। वह एक product है, और इसे एक स्वामी टीम या नामित maintainers के साथ एक [इनर सोर्स](../इनर-सोर्स/) model चाहिए।
- जब नेतृत्व एक नियंत्रण तंत्र चाहता है। एक अनुमोदन board में बदला समुदाय स्वैच्छिक भागीदारी खो देता है और एक अड़चन बन जाता है।
- जब पूरे संगठन में केवल दो या तीन अभ्यासकर्ता हैं; एक साझा chat channel या नियमित जोड़ी बनाना पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टीम सीमाओं के पार मौन ज्ञान फैलाता है | समय खर्च करता है जो roadmap काम से प्रतिस्पर्धा करता है |
| दोहराए प्रयास और भिन्न tooling घटाता है | कुछ उत्साही लोगों पर निर्भर; उनके जाने या थकने पर फीका पड़ता है |
| अलग-थलग विशेषज्ञों को साथी, मार्गदर्शक, और एक करियर संकेत देता है | परिणाम बिखरे और मापने में कठिन हैं, इसलिए यह एक आसान budget कटौती है |
| संगति को आदेश के बजाय समझौते से उभरने देता है | वास्तविक प्रथा पर बिना प्रभाव के एक बातूनी दुकान में भटक सकता है |
| परिधीय भागीदारी के ज़रिए नवागंतुकों के लिए एक सुरक्षित प्रवेश मार्ग बनाता है | एक प्रतिध्वनि कक्ष या एक अनौपचारिक, अजवाबदेह अधिकार बनने का जोखिम |

केंद्रीय तनाव स्वैच्छिक ऊर्जा और संगठनात्मक समर्थन के बीच है। एक समुदाय आंतरिक प्रेरणा पर जीता है, और भारी प्रबंधन भागीदारी (उपस्थिति ट्रैकिंग, आदेशित output, ऊपर से निर्धारित एजेंडे) उस प्रेरणा को जल्दी सुखा देती है। फिर भी बिना किसी समर्थन वाला समुदाय नाज़ुक है, क्योंकि यह अवैतनिक शामों और एक समन्वयक की सद्भावना पर चलता है जो अंततः आगे बढ़ जाता है। व्यावहारिक मध्य संरक्षित समय, एक मामूली budget, प्रदर्शन बातचीत में मान्यता, और एक प्रायोजक है जो “आपने क्या वितरित किया?” के बजाय “आपको क्या चाहिए?” पूछता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक तीक्ष्ण क्षेत्र और एक वास्तविक दर्द से शुरू करें।** “हमारे अस्थिर परीक्षण” लोगों को आकर्षित करता है; “गुणवत्ता” नहीं।
- **एक स्थिर लय रखें।** एक पूर्वानुमेय लय (उदाहरण के लिए, हर दूसरे सप्ताह एक session और एक हमेशा-चालू chat channel) किसी भी एक महान session से अधिक मायने रखती है।
- **परिधि का स्वागत करें।** sessions record करें, छोटे सारांश लिखें, और सार्वजनिक रूप से प्रश्नों का उत्तर दें ताकि कभी उपस्थित न होने वाले लोग भी लाभ उठाएँ।
- **समन्वयक घुमाएँ।** rotation भार फैलाता है और समुदाय को एक व्यक्ति का project बनने से रोकता है।
- **छोटे artifacts उत्पन्न करें।** एक repository में एक कार्य उदाहरण एक लंबे slide deck को हराता है। Wenger और उनके सह-लेखक ज़ोर देते हैं कि साझा भंडार ही एक समुदाय को एक सामाजिक क्लब के बजाय एक community of practice बनाता है।
- **जो परिपक्व होता है उसे स्नातक करें।** जब एक अनुशंसित प्रथा कुछ ऐसी बनती है जिस पर टीमें निर्भर हैं, इसे एक स्वामी को सौंपें: एक platform टीम, एक inner-source maintainer समूह, या एक ADR (Architecture Decision Record)।
- **अपना काम कर चुके समुदायों को सेवानिवृत्त करें।** एक migration के इर्द-गिर्द एक समुदाय migration के साथ समाप्त होना चाहिए। अंत मनाना इसे फीका पड़ने देने से स्वस्थ है।
- **इसे एक टीम retrospective से अलग करें।** एक [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) एक टीम के काम करने के तरीके को सुधारता है; एक community of practice कई टीमों में एक शिल्प सुधारता है।

## ज्ञात उपयोग

- ज़ेरॉक्स के field-service तकनीशियनों ने अनौपचारिक रूप से मरम्मत ज्ञान साझा किया; Xerox ने बाद में इसे Eureka knowledge base के रूप में औपचारिक बनाया, community-of-practice साहित्य में अक्सर उद्धृत एक उदाहरण।
- स्पॉटिफ़ाई के “Scaling Agile” white paper ने guilds और chapters को स्वायत्त squads में विशेषज्ञों को जोड़ने वाली क्षैतिज संरचनाओं के रूप में वर्णित किया।
- *टीम टोपोलॉजीज़* अपने चार टीम प्रकारों के पूरक के रूप में communities of practice की अनुशंसा करती है, इस चेतावनी के साथ कि वे स्वैच्छिक हैं और enabling टीमों को प्रतिस्थापित नहीं करतीं।
- कई बड़े engineering संगठन frontend, सुरक्षा, परीक्षण, और site reliability के लिए guilds चलाते हैं, आमतौर पर chat channels, recorded talks, और साझा repositories द्वारा समर्थित।

## संबंधित पैटर्न

- [एनेबलिंग टीम](../एनेबलिंग-टीम/): दूसरों को एक क्षमता अपनाने में मदद करने के मिशन वाली एक वित्तपोषित टीम; एक समुदाय स्वैच्छिक, अंशकालिक समकक्ष है।
- [इनर सोर्स](../इनर-सोर्स/): टीमों में बनाए रखा साझा कोड; समुदाय अक्सर inner-source projects के बीज बोते हैं।
- [गोल्डन पाथ](../गोल्डन-पाथ/): जहाँ एक समुदाय की अनुशंसाएँ पहुँचती हैं जब एक platform टीम उन्हें product बनाती है।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): एक समुदाय से स्नातक होने वाली प्रथाओं के लिए एक बार-बार का स्वामी।
- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): वह टीम प्रकार जिसके विशेषज्ञों को एक समुदाय की सबसे अधिक ज़रूरत है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): उन परिपाटियों को दर्ज करने का एक टिकाऊ तरीका जिनकी एक समुदाय अनुशंसा करता है।
- [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/): उन निर्णयों के लिए जिन्हें एक समय-सीमा और एक स्पष्ट स्वामी चाहिए।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): एक टीम के भीतर सीखना, जहाँ एक समुदाय टीमों के पार सीखता है।

## संदर्भ और आगे पढ़ने के लिए

- Jean Lave और Etienne Wenger, *Situated Learning: Legitimate Peripheral Participation*, Cambridge University Press, 1991। वह पुस्तक जिसने शब्द प्रस्तुत किया।
- Etienne Wenger, *Communities of Practice: Learning, Meaning, and Identity*, Cambridge University Press, 1998। क्षेत्र, समुदाय, और अभ्यास का मूलभूत सिद्धांत।
- Etienne Wenger, Richard McDermott, और William M. Snyder, *Cultivating Communities of Practice: A Guide to Managing Knowledge*, Harvard Business School Press, 2002। संगठनों के लिए व्यावहारिक मार्गदर्शिका।
- Etienne Wenger-Trayner और Beverly Wenger-Trayner, “Introduction to communities of practice”। <https://www.wenger-trayner.com/introduction-to-communities-of-practice/>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Henrik Kniberg और Anders Ivarsson, “Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds”, white paper, 2012।
- Emily Webber, *Building Successful Communities of Practice*, 2016।
- Wikipedia, “Community of practice”। <https://en.wikipedia.org/wiki/Community_of_practice>
