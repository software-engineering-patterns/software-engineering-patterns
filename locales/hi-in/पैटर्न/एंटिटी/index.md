---
title: एंटिटी
slug: एंटिटी
category: domain-driven-design
kind: pattern
summary: एक domain object मॉडल करें जो अपने गुणों के बजाय समय और स्थिति बदलावों में एक निरंतर पहचान द्वारा परिभाषित हो।
aliases:
  - एंटिटी
  - सत्ता
  - संदर्भ ऑब्जेक्ट
  - Entity
  - Reference Object
tags:
  - domain-modeling
  - tactical-design
  - identity
  - object-oriented-design
related:
  - वैल्यू-ऑब्जेक्ट
  - एग्रीगेट
  - आइडेंटिटी-फ़ील्ड
  - रिपॉज़िटरी
  - डोमेन-मॉडल
  - फ़ैक्टरी
  - आइडेंटिटी-मैप
  - डोमेन-इवेंट
---
# एंटिटी

## सारांश

एक entity एक domain object है जिसकी पहचान उसके गुणों से अधिक मायने रखती है। एक ग्राहक जो अपना नाम, email, और पता बदलता है अभी भी वही ग्राहक है; दो ग्राहक जिनका संयोग से एक ही नाम है अभी भी दो ग्राहक हैं। आप एक entity को एक स्थिर पहचानकर्ता देते हैं, entities की तुलना उस पहचानकर्ता से करते हैं, और उसके गुणों को एक जीवनचक्र में बदलने देते हैं जबकि पहचान स्थिर रहती है।

## अन्य नाम

संदर्भ ऑब्जेक्ट (Reference Object, *Patterns of Enterprise Application Architecture* में Martin Fowler का शब्द, एक value object के विपरीत)। “entity” शब्द [entity-relationship मॉडलिंग](https://en.wikipedia.org/wiki/Entity%E2%80%93relationship_model) और Entity Framework जैसे object-relational mapping (ORM) frameworks में भी दिखता है, जहाँ इसका मतलब “एक table पर mapped एक class” है। वह एक persistence धारणा है; domain-driven design (DDD) entity पहचान के बारे में एक मॉडलिंग निर्णय है, और कई ORM “entities” को value objects के रूप में बेहतर मॉडल किया जाता है।

## उद्देश्य

उन चीज़ों का प्रतिनिधित्व करें जिन्हें domain समय के साथ व्यक्तियों के रूप में ट्रैक करता है, ताकि software एक चीज़ को उसके सभी बदलावों में अनुसरण कर सके, एक जैसी दिखने वाली चीज़ों में अंतर कर सके, और उस चीज़ के बदलने के नियमों को एक जगह रख सके।

## समस्या

एक loyalty कार्यक्रम सदस्यों को email पते द्वारा keyed सादे records के रूप में संग्रहीत करता है। यह तब तक काम करता है जब तक एक सदस्य अपना email नहीं बदलता। support टीम record अपडेट करती है, और अचानक सदस्य का points इतिहास, जो पुराने email द्वारा keyed था, किसी का नहीं रहता। एक और सदस्य एक बंद खाते के पुनर्चक्रित पते से sign up करता है और उस व्यक्ति के points विरासत में पाता है। एक डेटा migration दो “दोहरे” सदस्यों को विलय करता है जो एक नाम और जन्म तिथि साझा करते हैं, और वे वास्तव में जुड़वाँ हैं।

उनमें से हर bug का एक ही कारण है: सिस्टम ने *एक सदस्य कैसा दिखता है* को *वह कौन सा सदस्य है* से भ्रमित किया। email, नाम, और पता जैसे गुण बदल सकते हैं, और अलग व्यक्ति उन्हें साझा कर सकते हैं। कार्यक्रम को समानता की एक धारणा चाहिए जो बदलाव से बचे और संयोग पर निर्भर न हो।

एक दूसरी, शांत समस्या उसी कोड में बैठी है। सदस्यों के updates controllers और scripts में बिखरे हैं जो fields सीधे सेट करते हैं: `member.tier = "gold"`, `member.status = "closed"`। कुछ भी एक बंद सदस्य को points कमाने से, या योग्य ख़र्च के बिना एक tier सेट होने से नहीं रोकता। record की डेटाबेस में पहचान है, लेकिन उसके जीवनचक्र की रक्षा करने वाला कोई व्यवहार नहीं।

## संदर्भ और प्रभावी कारक

- **कुछ चीज़ें व्यक्तियों के रूप में ट्रैक की जाती हैं।** domain परवाह करता है कि कौन सा ग्राहक, कौन सा shipment, कौन सा बैंक खाता, केवल उनके रखे मानों की नहीं।
- **गुण बदलते हैं।** नाम, पते, statuses, और शेष बदलते हैं, कभी-कभी अक्सर; चीज़ को पूरे समय पहचानने योग्य रहना चाहिए।
- **हमशक्ल मौजूद हैं।** एक ही मूल्य पर एक ही items के दो ऑर्डर अभी भी दो ऑर्डर हैं।
- **पहचान सिस्टमों और समय में स्थिर होनी चाहिए।** वही सदस्य डेटाबेस में, events में, दूसरे [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) में, और वर्षों बाद support tickets में दिखता है।
- **पहचान महँगी है।** हर entity को ID निर्माण, lookup, जीवनचक्र प्रबंधन, और समवर्ती संशोधन की देखभाल चाहिए। सब कुछ एक entity बनाना उस लागत को गुणा करता है।
- **जीवनचक्र नियम कहीं होने चाहिए।** “एक बंद खाता points नहीं कमा सकता” समय के साथ एक व्यक्ति की स्थिति के बारे में एक नियम है।

## समाधान

जब एक object उसके गुणों के बजाय उसकी पहचान से भिन्न होता है, तो मॉडल में उस पहचान को प्राथमिक बनाएँ। class परिभाषा को जीवनचक्र निरंतरता और पहचान पर केंद्रित रखें: इसे एक पहचानकर्ता दें जो संबंधित दायरे में अद्वितीय हो और कभी न बदले, समानता को केवल उस पहचानकर्ता के संदर्भ में परिभाषित करें, और गुणों को ऐसे methods के ज़रिए विकसित होने दें जो domain के नियम लागू करते हैं।

मुख्य निर्णय हैं:

- **पहचान कहाँ से आती है।** domain एक दे सकता है (एक passport संख्या, एक vehicle identification संख्या), application एक उत्पन्न कर सकता है (एक [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier), आमतौर पर जल्दी उत्पन्न ताकि entity के सहेजे जाने से पहले उसकी पहचान हो), या डेटाबेस एक सौंप सकता है (एक auto-increment key, जिसका मतलब है कि entity की persist होने तक कोई पहचान नहीं)। application द्वारा नियंत्रित IDs पसंद करें।
- **समानता का क्या मतलब है।** दो entity objects एक ही entity हैं अगर और केवल अगर उनका एक ही पहचानकर्ता और प्रकार हो। गुण मान समानता के लिए अप्रासंगिक हैं।
- **क्या बदल सकता है, और कैसे।** setters के बजाय इरादा-प्रकट करने वाले methods (`changeEmail`, `close`, `earnPoints`) उजागर करें, और उनके अंदर जीवनचक्र नियम लागू करें।
- **इसके बजाय क्या एक value है।** वर्णनात्मक गुणों को [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) (`EmailAddress`, `PostalAddress`, `Points`) में ले जाएँ ताकि entity सुव्यवहारी values के चारों ओर एक पतला पहचान-और-जीवनचक्र खोल हो।

प्रतिभागी हैं:

- **Entity**: पहचान, जीवनचक्र स्थिति, और व्यवहार।
- **पहचानकर्ता**: अक्सर अपना छोटा value type ताकि अलग entities के IDs मिलाए न जा सकें।
- **Value objects**: वे गुण जो entity रखती है।
- **एक [रिपॉज़िटरी](../रिपॉज़िटरी/)**: पहचान द्वारा entities खोजती और संग्रहीत करती है।
- **एक [फ़ैक्टरी](../फ़ैक्टरी/)** या निर्माण method: पहचान सौंपता है और प्रारंभिक मान्य स्थिति स्थापित करता है।

## संरचना

```mermaid
classDiagram
    class Member {
        +MemberId id
        -EmailAddress email
        -Tier tier
        -MemberStatus status
        -Points balance
        +changeEmail(EmailAddress)
        +earn(Points)
        +close(reason)
        +equals(Member) bool
    }
    class MemberId {
        +string value
    }
    class EmailAddress {
        +string value
    }
    class Points {
        +number amount
        +add(Points) Points
    }
    Member --> MemberId : identified by
    Member --> EmailAddress
    Member --> Points
    MemberRepository ..> Member : finds by MemberId
```

`Member` entity की पहचान एक `MemberId` से होती है जो कभी नहीं बदलता। उसका email, tier, और points शेष value objects हैं जो बदलने पर बदले जाते हैं, उत्परिवर्तित नहीं। repository सदस्यों को ID द्वारा खोजती है, email द्वारा कभी नहीं, इसलिए एक बदला email सदस्य को संदर्भित करने वाली किसी भी चीज़ को अनाथ नहीं कर सकता।

## उदाहरण

```typescript
// Identity as its own type, so a MemberId cannot be passed where an OrderId is expected.
export class MemberId {
  private constructor(readonly value: string) {}
  static generate(): MemberId {
    return new MemberId(crypto.randomUUID());
  }
  static from(value: string): MemberId {
    if (!/^[0-9a-f-]{36}$/.test(value)) throw new Error(`Invalid member id: ${value}`);
    return new MemberId(value);
  }
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }
}

// Value objects: compared by value, immutable.
export class EmailAddress {
  private constructor(readonly value: string) {}
  static parse(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(normalized);
  }
}

export class Points {
  constructor(readonly amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Points must be a non-negative integer");
  }
  add(other: Points): Points {
    return new Points(this.amount + other.amount);
  }
}

type Tier = "standard" | "silver" | "gold";
type MemberStatus = "active" | "closed";

export type MemberEvent =
  | { type: "MemberEmailChanged"; memberId: string; from: string; to: string }
  | { type: "PointsEarned"; memberId: string; points: number; balance: number }
  | { type: "MemberPromoted"; memberId: string; tier: Tier }
  | { type: "MemberClosed"; memberId: string; reason: string };

export interface MemberSnapshot {
  id: string;
  email: string;
  tier: Tier;
  status: MemberStatus;
  balance: number;
  lifetimePoints: number;
}

export class Member {
  private readonly pending: MemberEvent[] = [];

  private constructor(
    readonly id: MemberId,
    private email: EmailAddress,
    private tier: Tier,
    private status: MemberStatus,
    private balance: Points,
    private lifetimePoints: Points,
  ) {}

  // Creation: identity is assigned here, before the member is ever saved.
  static enroll(email: EmailAddress): Member {
    return new Member(MemberId.generate(), email, "standard", "active", new Points(0), new Points(0));
  }

  // Reconstitution from storage: no rules re-run, no events raised.
  static fromSnapshot(s: MemberSnapshot): Member {
    return new Member(
      MemberId.from(s.id), EmailAddress.parse(s.email), s.tier, s.status,
      new Points(s.balance), new Points(s.lifetimePoints),
    );
  }

  changeEmail(next: EmailAddress): void {
    this.ensureActive();
    if (next.value === this.email.value) return;
    this.pending.push({ type: "MemberEmailChanged", memberId: this.id.value, from: this.email.value, to: next.value });
    this.email = next;
  }

  earn(points: Points): void {
    this.ensureActive();
    this.balance = this.balance.add(points);
    this.lifetimePoints = this.lifetimePoints.add(points);
    this.pending.push({ type: "PointsEarned", memberId: this.id.value, points: points.amount, balance: this.balance.amount });
    this.promoteIfQualified();
  }

  close(reason: string): void {
    if (this.status === "closed") return;
    this.status = "closed";
    this.pending.push({ type: "MemberClosed", memberId: this.id.value, reason });
  }

  equals(other: Member): boolean {
    return this.id.equals(other.id); // identity, never attributes
  }

  pullEvents(): MemberEvent[] {
    return this.pending.splice(0, this.pending.length);
  }

  toSnapshot(): MemberSnapshot {
    return {
      id: this.id.value, email: this.email.value, tier: this.tier, status: this.status,
      balance: this.balance.amount, lifetimePoints: this.lifetimePoints.amount,
    };
  }

  private promoteIfQualified(): void {
    const next: Tier = this.lifetimePoints.amount >= 50_000 ? "gold"
      : this.lifetimePoints.amount >= 10_000 ? "silver" : "standard";
    if (next !== this.tier && next !== "standard") {
      this.tier = next;
      this.pending.push({ type: "MemberPromoted", memberId: this.id.value, tier: next });
    }
  }

  private ensureActive(): void {
    if (this.status !== "active") throw new Error(`Member ${this.id.value} is closed`);
  }
}
```

इसका उपयोग पहचान को अपना काम करते दिखाता है। सदस्य email बदलता है और फिर भी अपने points रखता है, और समान गुणों वाले दो सदस्य भिन्न रहते हैं।

```typescript
interface MemberRepository {
  findById(id: MemberId): Promise<Member | undefined>;
  save(member: Member): Promise<void>;
}

async function recordPurchase(members: MemberRepository, memberId: string, spendCents: number): Promise<void> {
  const member = await members.findById(MemberId.from(memberId));
  if (!member) throw new Error(`No member ${memberId}`);
  member.earn(new Points(Math.floor(spendCents / 100)));
  await members.save(member);
}

const ana = Member.enroll(EmailAddress.parse("ana@example.com"));
ana.earn(new Points(12_000));
ana.changeEmail(EmailAddress.parse("ana.lima@example.com"));
console.log(ana.toSnapshot().tier); // "silver": history followed the identity, not the email

const twinA = Member.enroll(EmailAddress.parse("twins@example.com"));
const twinB = Member.enroll(EmailAddress.parse("twins@example.com"));
console.log(twinA.equals(twinB)); // false: same attributes, different individuals

const reloaded = Member.fromSnapshot(ana.toSnapshot());
console.log(reloaded.equals(ana)); // true: different object in memory, same entity
```

`enroll` और `fromSnapshot` के बीच अलगाव पर ध्यान दें। एक नया सदस्य बनाना नियमों वाला एक domain event है; एक मौजूदा को load करना नहीं, इसलिए पुनर्गठन उस सत्यापन को छोड़ता है जो केवल नए सदस्यों पर लागू होता है और कोई events नहीं उठाता। और ध्यान दें कि `twinA` और `twinB` यहाँ केवल बात साबित करने के लिए एक email साझा करते हैं; क्या email सदस्यों में अद्वितीय होना चाहिए एक अलग नियम है जिसे एक अकेली entity अपने आप लागू नहीं कर सकती, क्योंकि यह कई सदस्यों में फैला है ([डोमेन सर्विस](../डोमेन-सर्विस/) और [एग्रीगेट](../एग्रीगेट/) देखें)।

## कब उपयोग करें

- domain समय के साथ एक व्यक्तिगत चीज़ को ट्रैक करता है: ग्राहक, खाते, ऑर्डर, shipments, policies, मरीज़, devices।
- समान गुणों वाले दो objects को अभी भी अलग माना जाना चाहिए।
- दूसरे objects, दूसरे संदर्भ, या बाहरी पक्षों को एक स्थिर संदर्भ द्वारा इस चीज़ को संदर्भित करना है।
- चीज़ का स्थितियों और अनुमत संक्रमणों के नियमों वाला एक जीवनचक्र है।
- इसके बदलावों को auditing, versioning, या समवर्तिता नियंत्रण चाहिए।

## कब उपयोग न करें

- जब केवल मान मायने रखता है: धन राशियाँ, तिथि ranges, एक label पर लिखे पते, रंग, माप। एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) उपयोग करें।
- सिर्फ़ इसलिए कि object अपनी डेटाबेस table में संग्रहीत है। persistence आकार पहचान तय नहीं करता; एक ऑर्डर पंक्ति एक ऑर्डर के अंदर एक value हो सकती है भले ही उसकी अपनी पंक्ति हो।
- जब “पहचान” वास्तव में एक प्राकृतिक key है जो बदल सकती है, जैसे एक email या एक फ़ोन नंबर। एक surrogate पहचानकर्ता उपयोग करें और प्राकृतिक key को एक गुण के रूप में रखें।
- read-only projections और रिपोर्टों के लिए। उन्हें आमतौर पर lookup के लिए एक ID चाहिए लेकिन कोई जीवनचक्र या व्यवहार नहीं; एक सादी डेटा संरचना या [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बदलाव के दौरान व्यक्तियों को सही ट्रैक करती है | ID निर्माण, lookup, और जीवनचक्र प्रबंधन चाहिए |
| जीवनचक्र नियम उस चीज़ के साथ रहते हैं जिसे वे नियंत्रित करते हैं | परिवर्तनशील स्थिति समवर्तिता संघर्षों को आमंत्रित करती है |
| संदर्भों में और समय के साथ स्थिर संदर्भ | अति-उपयोग सरल values को भारी objects में बदलता है |
| समानता असंदिग्ध और सस्ती है | पहचान को प्रतियों और caches में संगत रखना होगा |
| इसके साथ क्या हुआ इसके events के लिए स्वाभाविक घर | बिना व्यवहार वाले setters के एक थैले में बिगड़ना आसान |

केंद्रीय तनाव पहचान और सरलता के बीच है। पहचान वह है जो एक entity को उपयोगी बनाती है, और वही उसे महँगा भी बनाती है: परिवर्तनशील, साझा, persisted, समवर्ती रूप से संपादित। सबसे अच्छे entity मॉडल स्वयं entity को पतला रखते हैं (एक ID, एक जीवनचक्र, और संक्रमणों की रक्षा करने वाले नियम) और वर्णनात्मक डेटा को अपरिवर्तनीय value objects में धकेलते हैं। संदेह हो तो, एक अवधारणा को पहले एक value के रूप में मॉडल करें और उसे केवल तब entity में पदोन्नत करें जब domain वास्तव में उसे एक व्यक्ति के रूप में ट्रैक करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **application में IDs उत्पन्न करें।** UUIDs या समान आपको एक entity बनाने, उसे events में संदर्भित करने, और उसे एक कदम में सहेजने देते हैं, एक auto-increment key के लिए डेटाबेस के round-trip के बिना।
- **अपने IDs को type करें।** एक `MemberId` class या एक branded string type एक ऑर्डर ID को वहाँ पास करने से रोकता है जहाँ एक सदस्य ID होनी चाहिए।
- **ID द्वारा समानता, संदर्भ द्वारा नहीं।** अलग से load किए दो in-memory objects एक ही entity का प्रतिनिधित्व कर सकते हैं। एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) एक unit of work के भीतर प्रति ID एक object रखता है, अगर आपको वह गारंटी चाहिए।
- **public setters से बचें।** operations का नाम domain कार्यों पर रखें ताकि [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) API में दिखे और नियमों का एक घर हो। केवल getters और setters वाली एक entity एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) का लक्षण है।
- **निर्माण को पुनर्गठन से अलग करें।** निर्माण पर मान्य करें और events उठाएँ; भंडारण से load करते समय दोनों छोड़ें।
- **विशिष्टता के दायरे का ध्यान रखें।** एक ऑर्डर पंक्ति संख्या केवल अपने ऑर्डर के भीतर अद्वितीय है। ऐसी स्थानीय पहचानें एक [एग्रीगेट](../एग्रीगेट/) के अंदर entities की हैं, aggregate root के ज़रिए संदर्भित।
- **समवर्तिता।** जब कई उपयोगकर्ता एक ही entity संपादित कर सकते हैं तो एक version संख्या जोड़ें और [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) उपयोग करें।
- **Persistence mapping।** एक [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) entity का ID उसकी डेटाबेस पंक्ति में संग्रहीत करता है; mapping को मॉडल निर्धारित नहीं करना चाहिए।

## ज्ञात उपयोग

- एवन्स का *Domain-Driven Design* अपने shipping उदाहरण में cargo, ग्राहकों, और voyages जैसी entities उपयोग करता है, और उनकी तुलना value objects से करता है।
- माइक्रोसॉफ़्ट का .NET microservices मार्गदर्शन अपने eShopOnContainers संदर्भ application में पहचान-आधारित समानता वाली entity base classes दिखाता है।
- जावा Persistence API (JPA) और Entity Framework Core दोनों पहचानकर्ताओं वाले objects को डेटाबेस पंक्तियों पर map करते हैं, और कई DDD codebases persistence चिंताओं को किनारों पर रखते हुए उनके ऊपर domain entities बनाते हैं।

## संबंधित पैटर्न

- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): गुणों द्वारा परिभाषित समकक्ष; एक entity के अधिकांश गुण value objects होने चाहिए।
- [एग्रीगेट](../एग्रीगेट/): entities और values का एक समूह जिसकी root और संगति सीमा एक entity है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): पहचान द्वारा entities संग्रहीत और पुनः प्राप्त करती है।
- [फ़ैक्टरी](../फ़ैक्टरी/): entities को एक मान्य प्रारंभिक स्थिति में बनाता है और पहचान सौंपता है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): एक entity का ID सहेजने के लिए persistence पैटर्न।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): एक session के भीतर प्रति entity पहचान एक in-memory object सुनिश्चित करता है।
- [डोमेन इवेंट](../डोमेन-इवेंट/): दर्ज करता है कि एक entity के साथ उसके जीवनचक्र में क्या हुआ।
- [डोमेन मॉडल](../डोमेन-मॉडल/): समग्र मॉडल जिसमें entities रहती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 5, “A Model Expressed in Software”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 5, “Entities”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002।
- Martin Fowler, “EvansClassification”, martinfowler.com। <https://martinfowler.com/bliki/EvansClassification.html>
- Microsoft, “Design a microservice domain model”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, “Using tactical DDD to design microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett और Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015। <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Wikipedia, “Identity (object-oriented programming)”। <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
