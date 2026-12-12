---
title: फ़ॉरेन की मैपिंग
slug: फ़ॉरेन-की-मैपिंग
category: enterprise-application
kind: pattern
summary: एक ऑब्जेक्ट रेफ़रेंस को रेफ़र करने वाली टेबल में एक foreign key कॉलम से मैप करें, और एक संग्रह को उन foreign keys से मैप करें जो उसके owner की ओर वापस इशारा करती हैं।
aliases:
  - फ़ॉरेन की मैपिंग
  - Foreign Key Association
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - एसोसिएशन-टेबल-मैपिंग
  - डिपेंडेंट-मैपिंग
  - आइडेंटिटी-फ़ील्ड
  - आइडेंटिटी-मैप
  - लेज़ी-लोड
  - डेटा-मैपर
  - यूनिट-ऑफ़-वर्क
  - n1-क्वेरी-समस्या
---
# फ़ॉरेन की मैपिंग

## सारांश

Foreign Key Mapping दो ऑब्जेक्ट के बीच एक रेफ़रेंस को उनकी टेबल के बीच एक [foreign key](https://en.wikipedia.org/wiki/Foreign_key) में बदलता है। एक एकल-मान रेफ़रेंस रेफ़र करने वाली पंक्ति में एक कॉलम बन जाता है जो दूसरी पंक्ति की key रखता है; एक संग्रह उल्टे तरीके से संग्रहीत होता है, child पंक्तियों में foreign keys के रूप में जो owner की ओर वापस इशारा करती हैं। mapper दोनों दिशाओं में इन-मेमोरी रेफ़रेंस और key मानों के बीच अनुवाद करता है।

## अन्य नाम

फ़ॉरेन की एसोसिएशन (Foreign Key Association)। अधिकांश ऑब्जेक्ट-रिलेशनल मैपिंग (ORM) टूल इसे किसी नाम के बजाय अपने एनोटेशन के ज़रिए वर्णित करते हैं: Hibernate और Java Persistence API में “many-to-one” और “one-to-many”, Rails में “belongs_to” और “has_many”, और Entity Framework Core में “आवश्यक” या “वैकल्पिक” संबंध।

## उद्देश्य

जब आप ऑब्जेक्ट को एक रिलेशनल डेटाबेस में संग्रहीत करते हैं तो उनके बीच की कड़ियों को संरक्षित करें, कड़ियों के लिए डेटाबेस के अपने तंत्र का उपयोग करते हुए, ताकि आप लोड पर ऑब्जेक्ट ग्राफ़ फिर से बना सकें और डेटाबेस द्वारा लागू referential integrity रख सकें।

## समस्या

ऑब्जेक्ट एक-दूसरे को सीधे रेफ़र करते हैं। एक सपोर्ट डेस्क एप्लिकेशन में, एक `Agent` ऑब्जेक्ट उस `Team` का रेफ़रेंस रखता है जिससे वह संबंधित है, और एक `Team` अपने एजेंटों की एक सूची रखती है। वे रेफ़रेंस मेमोरी पते हैं। प्रोसेस समाप्त होने के बाद उनका कोई अर्थ नहीं, और एक रिलेशनल टेबल उन्हें संग्रहीत नहीं कर सकती।

टेबल पंक्तियों को एक अलग तरीके से जोड़ती हैं: दूसरी पंक्ति की key को एक सामान्य मान के रूप में संग्रहीत करके। [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) यहाँ तेज़ी से दिखता है। ऑब्जेक्ट एक फ़ील्ड में रेफ़रेंस का एक संग्रह रख सकते हैं, जबकि एक रिलेशनल कॉलम एक मान रखता है, इसलिए एक टीम [first normal form](https://en.wikipedia.org/wiki/First_normal_form) छोड़े बिना एक अकेले सेल में “एजेंट IDs की एक सूची” नहीं रख सकती। एक one-to-many कड़ी को पलटना होगा: many पक्ष key रखता है, और one पक्ष एक क्वेरी से अपने children खोजता है।

इसलिए आपको एक अनुशासित अनुवाद चाहिए। सहेजने पर, हर रेफ़रेंस को एक key में बदलें। लोड पर, हर key को वापस एक रेफ़रेंस में बदलें, पहले से मेमोरी में मौजूद एक ऑब्जेक्ट की दूसरी कॉपी बनाए बिना। और जब कोई एक संग्रह बदलता है (एक एजेंट को Billing से Escalations में ले जाता है), तो पता लगाएँ कि कौन सी पंक्तियाँ अपडेट करनी हैं।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट दोनों तरफ़ नेविगेट करते हैं; टेबल एक दिशा संग्रहीत करती हैं।** एक टीम अपने एजेंट सूचीबद्ध करती है और एक एजेंट अपनी टीम जानता है, फिर भी डेटाबेस कड़ी को एक बार दर्ज करता है, `agents.team_id` में।
- **पहचान को round trip से बचना होगा।** एक ही टीम के दो एजेंटों को लोड करने के बाद एक ही `Team` ऑब्जेक्ट को रेफ़र करना होगा। वरना एक कॉपी के संपादन चुपचाप ग़ायब हो जाते हैं।
- **संग्रह जगह पर बदलते हैं।** कोड सूचियों से तत्व जोड़ता और हटाता है; डेटाबेस को विशिष्ट पंक्तियों के लिए inserts, updates, या deletes चाहिए।
- **बहुत eagerly लोड करना महँगा है।** लोड पर हर foreign key का अनुसरण आधे डेटाबेस को मेमोरी में खींच सकता है। उनका आलस्य से अनुसरण हर पंक्ति के लिए एक क्वेरी पैदा कर सकता है।
- **डेटाबेस आपकी रक्षा कर सकता है।** एक foreign key constraint अनाथ रेफ़रेंस अस्वीकार करता है। वास्तविक constraints पर मैपिंग एप्लिकेशन कोड में बग होने पर भी ख़राब डेटा को बाहर रखती है।
- **लेखन क्रम मायने रखता है।** एक पंक्ति को मौजूद होना चाहिए इससे पहले कि दूसरी पंक्ति उसे रेफ़र कर सके, और एक parent को डिलीट नहीं किया जा सकता जबकि children अब भी उसकी ओर इशारा करते हैं।

## समाधान

हर मैप किए गए ऑब्जेक्ट को एक [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) दें ताकि उसके पास एक key हो जिसे दूसरी पंक्तियाँ संग्रहीत कर सकें। फिर हर संबंध को उसकी दिशा के अनुसार मैप करें:

- **एकल-मान रेफ़रेंस।** रेफ़र करने वाले ऑब्जेक्ट की टेबल में एक foreign key कॉलम जोड़ें। सहेजने पर, रेफ़र किए गए ऑब्जेक्ट की key (या null) लिखें। लोड पर, key पढ़ें और दूसरे mapper से ऑब्जेक्ट माँगें, पहले एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) जाँचते हुए ताकि आप पहले से लोड एक ऑब्जेक्ट का पुनः उपयोग करें।
- **संग्रह (one-to-many)।** child टेबल में owner की ओर इशारा करती एक foreign key रखें। लोड पर, owner key से child टेबल क्वेरी करें। सहेजने पर, संग्रह की तुलना डेटाबेस में मौजूद से करें और उन children को अपडेट करें जो जुड़े या छोड़े।

एक बदले संग्रह को सहेजने के तीन आम तरीके हैं। आप हर child पंक्ति को डिलीट और फिर से insert कर सकते हैं, जो केवल तब सुरक्षित है जब children विशेष रूप से owner के हों ([डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/) देखें)। आप child को एकमात्र पक्ष बना सकते हैं जो सहेजा जाता है: child की foreign key उसके back-reference को दर्शाती है, और owner की सूची एक केवल-पठन दृश्य है। या आप संग्रह का संग्रहीत keys से अंतर निकाल सकते हैं और लक्षित अपडेट जारी कर सकते हैं। अंतर उन children के लिए काम करता है जिनका अपना जीवन है, जैसे एजेंट, जिन्हें केवल इसलिए कभी डिलीट नहीं किया जाना चाहिए कि उन्होंने एक टीम छोड़ी।

प्रतिभागी:

- **रेफ़र करने वाला ऑब्जेक्ट** (`Agent`), जो मेमोरी में एक रेफ़रेंस और अपनी टेबल में एक foreign key कॉलम रखता है।
- **रेफ़र किया गया ऑब्जेक्ट** (`Team`), जिसका Identity Field key देता है।
- **Mappers**, हर क्लास के लिए एक, जो keys को रेफ़रेंस में और वापस बदलते हैं।
- **Identity Map**, जो हर पंक्ति के लिए एक इन-मेमोरी ऑब्जेक्ट की गारंटी देता है।

## संरचना

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    T["Team<br/>id, name<br/>members: Agent[]"]
    A["Agent<br/>id, name<br/>team: Team or null"]
  end
  subgraph Database["Database"]
    TT["teams<br/>id PK<br/>name"]
    AT["agents<br/>id PK<br/>name<br/>team_id FK"]
  end
  A -- "team" --> T
  T -- "members" --> A
  AT -- "team_id references teams.id" --> TT
  M["Mappers + Identity Map"] -. "key to reference" .-> Memory
  M -. "reference to key" .-> Database
```

मेमोरी में, संबंध दोनों दिशाओं में नेविगेट योग्य है। डेटाबेस में यह एक जगह रहता है: `agents` पर `team_id` कॉलम। mappers एजेंट के `team` फ़ील्ड और टीम की `members` सूची दोनों को भरने के लिए वह कॉलम पढ़ते हैं, और किसी भी पक्ष के बदलने पर उसे वापस लिखते हैं। identity map उनके बीच बैठता है ताकि Billing का हर एजेंट एक ही `Team` इंस्टेंस की ओर इशारा करे।

## उदाहरण

उदाहरण आम Node.js PostgreSQL क्लाइंट के आकार का एक छोटा SQL इंटरफ़ेस उपयोग करता है। दोनों mappers एक identity map साझा करते हैं, और `TeamMapper.saveMembership` एजेंटों को डिलीट करने के बजाय संग्रह का अंतर निकालता है।

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Team {
  readonly members: Agent[] = [];
  constructor(readonly id: number, public name: string) {}
}

class Agent {
  constructor(readonly id: number, public name: string, public team: Team | null) {}
}

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string; team_id: number | null };

class IdentityMap {
  readonly teams = new Map<number, Team>();
  readonly agents = new Map<number, Agent>();
}

class TeamMapper {
  constructor(private readonly db: Sql, private readonly map: IdentityMap) {}

  async find(id: number): Promise<Team> {
    const cached = this.map.teams.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<TeamRow>("SELECT id, name FROM teams WHERE id = $1", [id]);
    if (!row) throw new Error(`Team ${id} not found`);
    const team = new Team(row.id, row.name);
    this.map.teams.set(id, team); // register before loading members to stop cycles

    const rows = await this.db.query<AgentRow>(
      "SELECT id, name, team_id FROM agents WHERE team_id = $1 ORDER BY name",
      [id],
    );
    for (const r of rows) {
      const agent = this.map.agents.get(r.id) ?? new Agent(r.id, r.name, team);
      this.map.agents.set(r.id, agent);
      team.members.push(agent);
    }
    return team;
  }

  // Diff the in-memory collection against the stored foreign keys.
  async saveMembership(team: Team, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ id: number }>("SELECT id FROM agents WHERE team_id = $1", [team.id]);
    const before = new Set(stored.map((r) => r.id));
    const after = new Set(team.members.map((a) => a.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      // The team_id guard stops us from undoing a move another team already saved.
      await db.query("UPDATE agents SET team_id = NULL WHERE id = ANY($1) AND team_id = $2", [removed, team.id]);
    }
    if (added.length > 0) {
      await db.query("UPDATE agents SET team_id = $1 WHERE id = ANY($2)", [team.id, added]);
    }
  }
}

class AgentMapper {
  constructor(
    private readonly db: Sql,
    private readonly map: IdentityMap,
    private readonly teams: TeamMapper,
  ) {}

  async find(id: number): Promise<Agent> {
    const cached = this.map.agents.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<AgentRow>("SELECT id, name, team_id FROM agents WHERE id = $1", [id]);
    if (!row) throw new Error(`Agent ${id} not found`);
    // Single-valued reference: key to object, through the identity map.
    const team = row.team_id === null ? null : await this.teams.find(row.team_id);
    return this.map.agents.get(id) ?? this.register(new Agent(row.id, row.name, team));
  }

  async insert(name: string, team: Team | null): Promise<Agent> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO agents (name, team_id) VALUES ($1, $2) RETURNING id",
      [name, team?.id ?? null], // object to key
    );
    const agent = this.register(new Agent(row.id, name, team));
    team?.members.push(agent);
    return agent;
  }

  private register(agent: Agent): Agent {
    this.map.agents.set(agent.id, agent);
    return agent;
  }
}

function moveAgent(agent: Agent, to: Team): void {
  const from = agent.team;
  if (from) from.members.splice(from.members.indexOf(agent), 1);
  to.members.push(agent);
  agent.team = to; // keep both sides of the association consistent
}

// Usage: reassign an agent and persist both collections in one transaction.
export async function reassign(db: Sql, agentId: number, toTeamId: number): Promise<void> {
  const map = new IdentityMap();
  const teams = new TeamMapper(db, map);
  const agents = new AgentMapper(db, map, teams);

  const agent = await agents.find(agentId);
  const from = agent.team;
  const to = await teams.find(toTeamId);
  moveAgent(agent, to);

  await db.transaction(async (tx) => {
    await teams.saveMembership(to, tx);
    if (from) await teams.saveMembership(from, tx);
  });
}
```

तीन विवरणों पर ध्यान दें। `find` सदस्यों को लोड करने से पहले टीम को identity map में पंजीकृत करता है, जो एक चक्र (टीम एजेंट लोड करती है, एजेंट टीम लोड करता है) को हमेशा के लिए recurse होने से रोकता है। `moveAgent` संबंध के दोनों पक्षों को अपडेट करता है, क्योंकि मेमोरी में कुछ भी यह आपके लिए नहीं करता। और `AND team_id = $2` रक्षक सहेजने के क्रम को अप्रासंगिक बनाता है: अगर Escalations पहले सहेजता है और एजेंट का दावा करता है, तो Billing का बाद का “हटाओ” कोई मेल खाती पंक्ति नहीं पाता और एजेंट को छोड़ देता है।

मेल खाता स्कीमा छोटा है: `agents.team_id integer NULL REFERENCES teams(id)` और `team_id` पर एक इंडेक्स। कई डेटाबेस foreign key कॉलम को स्वचालित रूप से इंडेक्स नहीं करते, और इंडेक्स के बिना एक टीम पर हर `find` पूरी agents टेबल को स्कैन करता है।

## कब उपयोग करें

- दो क्लास में एक one-to-one या many-to-one संबंध है, जैसे एक ऑर्डर और उसका ग्राहक, या एक शिपमेंट और उसका गोदाम।
- एक parent में children का एक one-to-many संग्रह है जो अपने आप में स्वतंत्र ऑब्जेक्ट हैं, जैसे एक टीम और उसके एजेंट।
- आप चाहते हैं कि डेटाबेस एक constraint के साथ कड़ी पर [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) लागू करे।
- आप एक [डेटा मैपर](../डेटा-मैपर/) लिख या कॉन्फ़िगर कर रहे हैं और रेफ़रेंस persist करने का डिफ़ॉल्ट तरीका चाहिए।
- रिपोर्टिंग टूल में क्वेरी को सादे SQL से सीधे टेबल join करने में सक्षम होना चाहिए।

## कब उपयोग न करें

- संबंध many-to-many है, जैसे कर्मचारी और कौशल। एक foreign key कॉलम कई मान नहीं रख सकता; [एसोसिएशन टेबल मैपिंग](../एसोसिएशन-टेबल-मैपिंग/) उपयोग करें।
- children पूरी तरह एक अकेले parent के स्वामित्व में हैं, कभी साझा नहीं, और कभी अकेले क्वेरी नहीं होते। [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/) owner के mapper को बिना अंतर के उन्हें थोक में सहेजने देता है।
- रेफ़र किया गया “ऑब्जेक्ट” वास्तव में बिना पहचान का एक मान है, जैसे एक पैसे की राशि या पता। [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/) उपयोग करें और इसके फ़ील्ड owner की पंक्ति में संग्रहीत करें।
- रेफ़र किया गया डेटा एक दूसरी सर्विस या डेटाबेस में रहता है। एक foreign key उस सीमा को पार नहीं कर सकती; दूरस्थ आइडेंटिफ़ायर को एक सादे मान के रूप में संग्रहीत करें और स्वीकार करें कि कुछ भी इसे लागू नहीं करता।
- एक पूरा उपग्राफ़ केवल एक blob के रूप में लोड और सहेजा जाता है और कभी क्वेरी नहीं होता। [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) सरल हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटाबेस की मूल कड़ी का उपयोग करता है, इसलिए constraints, cascades, और joins सभी काम करते हैं। | संग्रह उल्टे संग्रहीत होते हैं, इसलिए एक सूची सहेजने का मतलब child पंक्तियों का अंतर निकालना या फिर से लिखना है। |
| स्कीमा normalized और किसी भी SQL टूल से पठनीय रहता है। | एक ग्राफ़ को भोलेपन से लोड करना [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) को ट्रिगर करता है। |
| हर रेफ़रेंस के लिए एक कॉलम संग्रहीत और इंडेक्स करने में सस्ता है। | many-to-many कड़ियों को एक अलग पैटर्न चाहिए। |
| हर रिलेशनल डेटाबेस और हर ORM के साथ काम करता है। | insert और delete क्रम को constraints का सम्मान करना होगा, जो batching को जटिल बनाता है। |
| मेमोरी में द्विदिश नेविगेशन भंडारण में कुछ अतिरिक्त नहीं लेता। | दोनों इन-मेमोरी पक्षों को हाथ से सुसंगत रखना होगा। |

केंद्रीय तनाव इस बीच है कि ऑब्जेक्ट संग्रह कैसे रखते हैं और टेबल कड़ियाँ कैसे रखती हैं। Foreign Key Mapping टेबल के दृष्टिकोण को अपनाता है, जो आपको integrity, normal form, और सादी SQL पहुँच ख़रीदता है, और बदले में आपके मैपिंग कोड को संग्रह संपादनों को पंक्ति अपडेट में अनुवाद करना होगा और तय करना होगा कि ग्राफ़ का कितना लोड करना है। अधिकांश बग उस अनुवाद में रहते हैं, ख़ासकर संग्रहों के सहेजने के रास्ते में और lazy loads की आकस्मिक श्रृंखलाओं में।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक owning पक्ष चुनें।** द्विदिश संबंधों में, तय करें कि किस पक्ष की स्टेट लिखी जाती है। Java Persistence API इसे “owning side” कहता है और सहेजने पर दूसरे पक्ष (`mappedBy`) को अनदेखा करता है। दोनों पक्षों से लिखना परस्पर विरोधी अपडेट को आमंत्रित करता है।
- **N+1 से बचने के लिए लोड batch करें।** जब आप 200 ऑर्डर लोड करते हैं, तो उनकी ग्राहक IDs एकत्र करें और ग्राहकों को एक `WHERE id = ANY($1)` क्वेरी में लाएँ, या join करें। उन रेफ़रेंस के लिए [लेज़ी लोड](../लेज़ी-लोड/) के साथ मिलाएँ जिनका आप शायद ही कभी अनुसरण करते हैं।
- **लेखन को निर्भरता से क्रमित करें।** children से पहले parents insert करें और parents से पहले children डिलीट करें। एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) अपने लंबित बदलावों को क्रमबद्ध कर सकता है, या आप सपोर्ट करने वाले डेटाबेस में constraints को `DEFERRABLE INITIALLY DEFERRED` घोषित कर सकते हैं।
- **delete नियम जानबूझकर चुनें।** `ON DELETE CASCADE` स्वामित्व वाले children के लिए सही है, `SET NULL` एजेंट की टीम जैसी वैकल्पिक कड़ियों के लिए उपयुक्त है, और `RESTRICT` उन रिकॉर्ड की रक्षा करता है जिन्हें आपको कभी अनाथ नहीं करना चाहिए।
- **हर foreign key कॉलम को इंडेक्स करें** जिससे आप क्वेरी करते हैं। parent deletes पर constraint जाँचों को भी इसकी ज़रूरत है।
- **स्थानांतरण मामले का टेस्ट करें।** सबसे पेचीदा बग तब दिखते हैं जब एक ऑब्जेक्ट एक ही ट्रांज़ैक्शन में एक संग्रह छोड़ता है और दूसरे में शामिल होता है। दोनों सहेजने के क्रम टेस्ट करें।

## ज्ञात उपयोग

- Hibernate और दूसरे Java Persistence API प्रदाता `@ManyToOne` और `@OneToMany` संबंधों को foreign key कॉलम से मैप करते हैं, `@JoinColumn` कॉलम का नाम रखता है।
- Ruby on Rails Active Record child टेबल पर एक `<name>_id` कॉलम के साथ `belongs_to` और `has_many` लागू करता है।
- Entity Framework Core foreign key प्रॉपर्टी के साथ one-to-many और one-to-one संबंध मॉडल करता है और migrations में constraints जनरेट कर सकता है।
- Django का `ForeignKey` फ़ील्ड एक `<name>_id` कॉलम, एक constraint, और एक इंडेक्स बनाता है, और एक related manager के ज़रिए उल्टा संग्रह उजागर करता है।

## संबंधित पैटर्न

- [एसोसिएशन टेबल मैपिंग](../एसोसिएशन-टेबल-मैपिंग/): many-to-many कड़ियों के लिए विकल्प, एक अलग link टेबल का उपयोग करते हुए।
- [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/): एक विशेषीकरण जहाँ owner का mapper विशेष रूप से स्वामित्व वाले children को सहेजता है, जो संग्रह अपडेट को सरल बनाता है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): वह key देता है जिसे एक foreign key संग्रहीत करती है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): सुनिश्चित करता है कि एक foreign key का अनुसरण पहले से मेमोरी में मौजूद ऑब्जेक्ट लौटाए।
- [लेज़ी लोड](../लेज़ी-लोड/): एक foreign key का अनुसरण तब तक टालता है जब तक कोड रेफ़रेंस को न छुए।
- [डेटा मैपर](../डेटा-मैपर/): वह परत जो आमतौर पर यह मैपिंग लागू करती है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): inserts और deletes को क्रमित करता है ताकि constraints संतुष्ट हों।
- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): एक समय में एक पंक्ति foreign keys का अनुसरण करते समय क्लासिक प्रदर्शन जाल।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत, object-relational संरचनात्मक पैटर्न पर अध्याय में। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Foreign Key Mapping”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/foreignKeyMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010। “Keyless Entry” अध्याय foreign key constraints घोषित करने के पक्ष में तर्क देता है। <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, “Mapping Objects to Relational Databases: O/R Mapping In Detail”, Agile Data। <http://www.agiledata.org/essays/mappingObjects.html>
- PostgreSQL दस्तावेज़ीकरण, “Constraints” (foreign keys और referential actions)। <https://www.postgresql.org/docs/current/ddl-constraints.html>
- Microsoft, “Introduction to relationships”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/relationships>
- Ruby on Rails Guides, “Active Record Associations”। <https://guides.rubyonrails.org/association_basics.html>
- Hibernate ORM User Guide, “Associations”। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Wikipedia, “Foreign key”। <https://en.wikipedia.org/wiki/Foreign_key>
