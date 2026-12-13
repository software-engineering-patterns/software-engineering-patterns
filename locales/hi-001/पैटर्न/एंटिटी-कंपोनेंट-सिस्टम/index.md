---
title: एंटिटी कंपोनेंट सिस्टम
slug: एंटिटी-कंपोनेंट-सिस्टम
category: architecture
kind: pattern
summary: एक सिमुलेशन को सादे एंटिटी आइडेंटिफ़ायर, उनसे जुड़े केवल-डेटा कंपोनेंट, और ऐसे सिस्टम के रूप में मॉडल करें जो कंपोनेंट का एक दिया गया समूह रखने वाली हर एंटिटी पर व्यवहार चलाते हैं।
aliases:
  - एंटिटी कंपोनेंट सिस्टम
  - ECS
  - Entity-component-system
tags:
  - game-development
  - data-oriented-design
  - composition
  - performance
related:
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - टाइप-ऑब्जेक्ट
  - फ़्लाईवेट
  - ऑब्जेक्ट-पूल
  - एक्सटेंशन-ऑब्जेक्ट
  - ऑब्ज़र्वर
---
# एंटिटी कंपोनेंट सिस्टम

## सारांश

एंटिटी कंपोनेंट सिस्टम (ECS) पहचान, डेटा और व्यवहार को तीन अलग चीज़ों में अलग करता है। एक एंटिटी केवल एक ID है। कंपोनेंट एंटिटी से जुड़ी सादी डेटा संरचनाएँ हैं, जैसे `Position`, `Velocity`, या `Health`। सिस्टम ऐसे फ़ंक्शन हैं जो हर फ़्रेम या टिक पर उन सभी एंटिटी पर चलते हैं जिनके पास कंपोनेंट का एक विशेष संयोजन है। परिणाम क्लास पदानुक्रम के बिना लचीली संरचना है, और डेटा इस तरह व्यवस्थित है कि आधुनिक प्रोसेसर उसे जल्दी चबा सकें।

## अन्य नाम

ECS, entity-component-system। इसे कभी-कभी ढीले ढंग से “entity system” या “component-based architecture” कहा जाता है, हालाँकि वे नाम उस पुरानी शैली को भी कवर करते हैं जिसमें कंपोनेंट अपनी update मेथड वाले ऑब्जेक्ट हैं।

## उद्देश्य

डेटा के छोटे, पुनः उपयोग योग्य टुकड़ों को मिलाकर कई प्रकार के गेम या सिमुलेशन ऑब्जेक्ट बनाने दें, व्यवहार को कम संख्या के सिस्टम में रखें जिनमें से हर एक सभी प्रासंगिक एंटिटी पर एक काम करता है, और डेटा को इस तरह संग्रहीत करें कि वे सिस्टम उस पर कुशलता से पुनरावृत्ति कर सकें।

## समस्या

मान लीजिए आप एक ऑब्जेक्ट-ओरिएंटेड पदानुक्रम के साथ एक एक्शन गेम बना रहे हैं। आप `GameObject` से शुरू करते हैं, फिर `Character extends GameObject`, `Player extends Character`, `Enemy extends Character`। फिर डिज़ाइन एक टूटने योग्य क्रेट माँगता है जिसमें health है लेकिन हिलता नहीं, एक टरेट जो गोली चलाता है लेकिन हिलता नहीं, एक homing मिसाइल जो हिलती और फटती है लेकिन जिसमें health नहीं, और एक “possessed crate” जो एक दुश्मन की तरह हिलता और एक क्रेट की तरह टूटता है। हर नया विचार आपको पदानुक्रम फेरबदल करने या कोड दोहराने को मजबूर करता है, क्योंकि इनहेरिटेंस केवल एक अक्ष के साथ व्यवहार साझा कर सकता है। जल्द ही `GameObject` में तीस वैकल्पिक फ़ील्ड और फ़्लैग से भरी एक `update` मेथड है। यह क्लासिक diamond-and-blob समस्या है जिसने गेम स्टूडियो को [composition over inheritance](https://en.wikipedia.org/wiki/Composition_over_inheritance) की ओर धकेला।

पहला सुधार, हर गेम ऑब्जेक्ट के अंदर अपनी `update` मेथड वाले कंपोनेंट ऑब्जेक्ट रखना, मॉडलिंग समस्या हल करता है लेकिन एक और छोड़ता है। दस हज़ार ऑब्जेक्ट के साथ, हर फ़्रेम दस हज़ार वर्चुअल `update` मेथड कॉल करता है, हर एक heap में बिखरे कंपोनेंट तक पॉइंटर का पीछा करती है। प्रोसेसर अपना अधिकांश समय मेमोरी की प्रतीक्षा में बिताता है, क्योंकि कुछ भी [locality of reference](https://en.wikipedia.org/wiki/Locality_of_reference) के लिए व्यवस्थित नहीं है। गेम धीमा है भले ही हर अपडेट बहुत कम करता है।

## संदर्भ और प्रभावी कारक

- **ऑब्जेक्ट प्रकार संयोजनात्मक रूप से गुणा होते हैं।** डिज़ाइनर क्षमताओं को मुक्त रूप से मिलाना चाहते हैं, अक्सर डेटा फ़ाइलों से, प्रोग्रामर बदलावों के बिना।
- **इनहेरिटेंस केवल एक अक्ष के साथ साझा करता है।** क्रॉस-कटिंग क्षमताएँ (हिलता है, जलता है, उठाया जा सकता है) एक ट्री में फ़िट नहीं होतीं।
- **हज़ारों ऑब्जेक्ट हर फ़्रेम अपडेट होते हैं।** 60 फ़्रेम-प्रति-सेकंड बजट सब कुछ के लिए लगभग 16 मिलीसेकंड है।
- **मेमोरी पहुँच प्रदर्शन पर हावी है।** पैक किए गए ऐरे पर पुनरावृत्ति [CPU caches](https://en.wikipedia.org/wiki/CPU_cache) के कारण पॉइंटर का अनुसरण करने से कहीं तेज़ है।
- **व्यवहार अक्सर कई कंपोनेंट में फैलता है।** गति को position और velocity चाहिए; क्षति को health और एक प्रभाव चाहिए।
- **अपडेट का क्रम मायने रखता है।** गति से पहले इनपुट, टकराव से पहले गति, रेंडरिंग से पहले टकराव।

## समाधान

ऑब्जेक्ट को तीन भूमिकाओं में बाँटें और उन्हें सख़्ती से अलग रखें।

प्रतिभागी ये हैं:

- **एंटिटी**: एक अद्वितीय आइडेंटिफ़ायर, अक्सर बस एक integer (कभी-कभी पुरानी ID पहचानने के लिए एक generation काउंटर के साथ)। इसका अपना कोई डेटा और कोई व्यवहार नहीं।
- **कंपोनेंट**: एक पहलू का एक सादा डेटा रिकॉर्ड, जैसे position, velocity, health, sprite, या “player controlled”। कंपोनेंट में तुच्छ हेल्पर के अलावा कोई मेथड नहीं। एक एंटिटी का “प्रकार” बस उसके कंपोनेंट का समूह है।
- **सिस्टम**: एक फ़ंक्शन जो कंपोनेंट के एक दिए गए समूह वाली सभी एंटिटी के लिए क्वेरी करता है और उन्हें प्रोसेस करता है। movement सिस्टम दोनों रखने वाली हर एंटिटी के लिए `Velocity` पढ़ता है और `Position` लिखता है। सिस्टम हर टिक पर एक परिभाषित क्रम में चलते हैं।
- **World** (या रजिस्ट्री): सभी एंटिटी और कंपोनेंट भंडारण का मालिक है, क्वेरी का उत्तर देता है, और निर्माण और विनाश संभालता है।

भंडारण वह जगह है जहाँ ECS कार्यान्वयन सबसे अधिक भिन्न होते हैं। archetype-आधारित डिज़ाइन (Unity Entities, Bevy, Flecs) में, कंपोनेंट के एक ही समूह वाली एंटिटी हर कंपोनेंट के लिए एक कॉलम वाली टेबल में एक साथ संग्रहीत होती हैं, इसलिए एक क्वेरी सन्निहित ऐरे पर चलती है। sparse-set डिज़ाइन (EnTT, और नीचे का उदाहरण) में, हर कंपोनेंट प्रकार का अपना पैक किया गया ऐरे और एंटिटी से स्लॉट तक एक इंडेक्स है। दोनों “सभी चलती चीज़ों को अपडेट करो” को पैक किए गए डेटा पर एक तंग लूप में बदलते हैं, जो [data-oriented design](https://en.wikipedia.org/wiki/Data-oriented_design) का हृदय है।

## संरचना

```mermaid
flowchart LR
    subgraph World
      E[Entities: 1, 2, 3]
      P[Position store]
      V[Velocity store]
      H[Health store]
    end
    S1[Input system] -->|writes| V
    S2[Movement system] -->|reads| V
    S2 -->|writes| P
    S3[Damage system] -->|writes| H
    S4[Render system] -->|reads| P
    L[Game loop] --> S1 --> S2 --> S3 --> S4
```

गेम लूप हर फ़्रेम में एक बार हर सिस्टम को क्रम से कॉल करता है। सिस्टम कभी एक-दूसरे को कॉल नहीं करते और कभी एंटिटी स्टेट नहीं रखते; वे क्वेरी के ज़रिए कंपोनेंट स्टोर पढ़ते और लिखते हैं। एंटिटी 3 के पास केवल एक `Position` (एक स्थिर क्रेट) हो सकता है, इसलिए movement सिस्टम उसे कभी नहीं देखता, जबकि render सिस्टम उसे फिर भी बनाता है। एक नई क्षमता जोड़ने का मतलब एक कंपोनेंट और, ज़रूरत हो तो, एक सिस्टम जोड़ना है, किसी मौजूदा एंटिटी “क्लास” को छुए बिना।

## उदाहरण

यह TypeScript कार्यान्वयन sparse-set भंडारण और टाइप्ड कंपोनेंट key का उपयोग करता है ताकि क्वेरी पूरी तरह type-checked हों। वास्तविक इंजन archetypes, बदलाव पहचान, और समानांतर शेड्यूलिंग जोड़ते हैं, लेकिन आकार वही है।

```typescript
export type Entity = number;

// Sparse set: dense arrays for fast iteration, a sparse index for O(1) lookup.
class ComponentStore<T> {
  private readonly sparse = new Map<Entity, number>();
  readonly entities: Entity[] = [];
  readonly values: T[] = [];

  set(entity: Entity, value: T): void {
    const index = this.sparse.get(entity);
    if (index !== undefined) { this.values[index] = value; return; }
    this.sparse.set(entity, this.entities.length);
    this.entities.push(entity);
    this.values.push(value);
  }

  get(entity: Entity): T | undefined {
    const index = this.sparse.get(entity);
    return index === undefined ? undefined : this.values[index];
  }

  has(entity: Entity): boolean {
    return this.sparse.has(entity);
  }

  delete(entity: Entity): void {
    const index = this.sparse.get(entity);
    if (index === undefined) return;
    const last = this.entities.length - 1;
    // Swap-remove keeps the dense arrays packed.
    this.entities[index] = this.entities[last]!;
    this.values[index] = this.values[last]!;
    this.sparse.set(this.entities[index]!, index);
    this.entities.pop();
    this.values.pop();
    this.sparse.delete(entity);
  }

  get size(): number {
    return this.entities.length;
  }
}

// A component type is a typed key; its data lives only in the world's stores.
export interface ComponentType<T> {
  readonly name: string;
  readonly _type?: T; // phantom field for type inference
}
export const defineComponent = <T>(name: string): ComponentType<T> => ({ name });

type Values<C extends readonly ComponentType<unknown>[]> = {
  [K in keyof C]: C[K] extends ComponentType<infer T> ? T : never;
};

export class World {
  private nextId: Entity = 1;
  private readonly stores = new Map<ComponentType<unknown>, ComponentStore<unknown>>();
  private readonly pendingDestroy = new Set<Entity>();

  spawn(): Entity {
    return this.nextId++;
  }

  add<T>(entity: Entity, type: ComponentType<T>, value: T): this {
    this.store(type).set(entity, value);
    return this;
  }

  remove<T>(entity: Entity, type: ComponentType<T>): void {
    this.store(type).delete(entity);
  }

  get<T>(entity: Entity, type: ComponentType<T>): T | undefined {
    return this.store(type).get(entity);
  }

  // Deferred so systems can destroy entities while iterating.
  destroy(entity: Entity): void {
    this.pendingDestroy.add(entity);
  }

  flush(): void {
    for (const entity of this.pendingDestroy) {
      for (const store of this.stores.values()) store.delete(entity);
    }
    this.pendingDestroy.clear();
  }

  // Yields every entity that has all the requested components.
  *query<C extends readonly ComponentType<unknown>[]>(...types: C): Generator<[Entity, ...Values<C>]> {
    const stores = types.map((t) => this.store(t));
    const smallest = stores.reduce((a, b) => (b.size < a.size ? b : a));
    for (const entity of [...smallest.entities]) {
      if (this.pendingDestroy.has(entity)) continue;
      if (!stores.every((s) => s.has(entity))) continue;
      yield [entity, ...(stores.map((s) => s.get(entity)) as Values<C>)];
    }
  }

  private store<T>(type: ComponentType<T>): ComponentStore<T> {
    let store = this.stores.get(type);
    if (!store) {
      store = new ComponentStore<unknown>();
      this.stores.set(type, store);
    }
    return store as ComponentStore<T>;
  }
}
```

यहाँ इस पर बना एक छोटा गेम है। ध्यान दें कि कोई `Player` या `Slime` क्लास नहीं; हर एंटिटी वही है जो उसके कंपोनेंट कहते हैं।

```typescript
// Components: plain data, no behavior.
interface Vec2 { x: number; y: number }
const Position = defineComponent<Vec2>("Position");
const Velocity = defineComponent<Vec2>("Velocity");
const Health = defineComponent<{ current: number; max: number }>("Health");
const DamageOverTime = defineComponent<{ perSecond: number; remaining: number }>("DamageOverTime");
const PlayerControlled = defineComponent<{ speed: number }>("PlayerControlled");

type System = (world: World, dt: number) => void;

// Systems: behavior over every entity with the right components.
const input = (keys: () => Set<string>): System => (world) => {
  const pressed = keys();
  for (const [, control, velocity] of world.query(PlayerControlled, Velocity)) {
    velocity.x = (pressed.has("ArrowRight") ? 1 : 0) - (pressed.has("ArrowLeft") ? 1 : 0);
    velocity.y = (pressed.has("ArrowDown") ? 1 : 0) - (pressed.has("ArrowUp") ? 1 : 0);
    velocity.x *= control.speed;
    velocity.y *= control.speed;
  }
};

const movement: System = (world, dt) => {
  for (const [, position, velocity] of world.query(Position, Velocity)) {
    position.x += velocity.x * dt;
    position.y += velocity.y * dt;
  }
};

const damageOverTime: System = (world, dt) => {
  for (const [entity, dot, health] of world.query(DamageOverTime, Health)) {
    const tick = Math.min(dt, dot.remaining);
    health.current -= dot.perSecond * tick;
    dot.remaining -= tick;
    if (dot.remaining <= 0) world.remove(entity, DamageOverTime);
  }
};

const death: System = (world) => {
  for (const [entity, health] of world.query(Health)) {
    if (health.current <= 0) world.destroy(entity);
  }
};

// Assemble entities from components instead of picking a class.
const world = new World();
const pressedKeys = new Set<string>();

const player = world.spawn();
world
  .add(player, Position, { x: 0, y: 0 })
  .add(player, Velocity, { x: 0, y: 0 })
  .add(player, Health, { current: 100, max: 100 })
  .add(player, PlayerControlled, { speed: 120 });

const poisonedSlime = world.spawn();
world
  .add(poisonedSlime, Position, { x: 200, y: 40 })
  .add(poisonedSlime, Velocity, { x: -30, y: 0 })
  .add(poisonedSlime, Health, { current: 20, max: 20 })
  .add(poisonedSlime, DamageOverTime, { perSecond: 8, remaining: 5 });

const crate = world.spawn();
world.add(crate, Position, { x: 50, y: 50 }); // no Velocity: movement ignores it

const systems: System[] = [input(() => pressedKeys), movement, damageOverTime, death];

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1); // clamp long pauses
  last = now;
  for (const system of systems) system(world, dt);
  world.flush();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

कुछ बातें ध्यान देने योग्य हैं। क्रेट के पास `Velocity` नहीं, इसलिए movement सिस्टम किसी `if (canMove)` जाँच के बिना उसे छोड़ देता है। ज़हर एक कंपोनेंट है जो जोड़ा और बाद में हटाया जाता है, जो एक एंटिटी के प्रकार को बदले बिना रनटाइम पर उसका व्यवहार बदलता है। विनाश को `flush` तक टाला गया है ताकि सिस्टम एक क्वेरी के बीच में सुरक्षित रूप से एंटिटी नष्ट कर सकें। और हर सिस्टम एक छोटा, केंद्रित फ़ंक्शन है जिसे आप तीन एंटिटी वाला एक छोटा world बनाकर और उसे एक बार कॉल करके टेस्ट कर सकते हैं।

## कब उपयोग करें

- आप कई ऑब्जेक्ट प्रकारों वाला एक गेम या सिमुलेशन बना रहे हैं जो अतिव्यापी, गैर-पदानुक्रमित तरीकों से क्षमताएँ साझा करते हैं।
- हज़ारों से लाखों एंटिटी हर टिक अपडेट होती हैं, और प्रदर्शन डेटा पर कुशल पुनरावृत्ति पर निर्भर है।
- डिज़ाइनरों या मॉडर्स को कंपोनेंट मिलाकर डेटा से नए ऑब्जेक्ट प्रकार परिभाषित करने में सक्षम होना चाहिए।
- व्यवहार स्वाभाविक रूप से एक अकेले ऑब्जेक्ट के भीतर के बजाय ऑब्जेक्ट के समूहों पर काम करता है (भौतिकी, AI, रेंडरिंग, नेटवर्किंग प्रतिकृति)।
- आप निश्चित, क्रमित सिमुलेशन चरण चाहते हैं जिन्हें प्रोफ़ाइल, समानांतर, या रीप्ले करना आसान हो।

## कब उपयोग न करें

- रिक्वेस्ट और ट्रांज़ैक्शन के आसपास बने बिज़नेस एप्लिकेशन, जैसे ऑर्डर या इनवॉइस। उनके ऑब्जेक्ट के स्थिर, अच्छी तरह समझे गए आकार हैं, और एक [डोमेन मॉडल](../डोमेन-मॉडल/) या सादी सर्विस बेहतर सेवा देती हैं।
- मुट्ठी भर ऑब्जेक्ट प्रकारों वाले छोटे गेम या प्रोटोटाइप। कुछ क्लास, या [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) की तरह कंपोनेंट वाले ऑब्जेक्ट, सरल हैं।
- ऐसा लॉजिक जो ज़्यादातर इवेंट-संचालित और विरल है (एक बारी-आधारित कार्ड गेम), जहाँ हर फ़्रेम हर एंटिटी पर पुनरावृत्ति प्रयास बर्बाद करती है।
- ऐसा कोड जिसके invariants को encapsulation से लागू होना चाहिए। ECS जानबूझकर कंपोनेंट डेटा को हर सिस्टम के लिए उजागर करता है, इसलिए आप ऑब्जेक्ट को अपनी स्टेट के रक्षक के रूप में खो देते हैं।
- जब आप एक ऐसे इंजन के भीतर काम कर रहे हैं जिसका मुख्य मॉडल ECS नहीं; इंजन से लड़ना ECS की बचत से अधिक ख़र्च करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लास पदानुक्रम के बिना क्षमताओं की मुक्त संरचना | एक “चीज़” का व्यवहार कई सिस्टम में फैला है, जिसका अनुसरण कठिन है |
| कैश-अनुकूल डेटा लेआउट और पैक किए गए ऐरे पर तंग लूप | कोई encapsulation नहीं: कोई भी सिस्टम किसी भी कंपोनेंट का डेटा बदल सकता है |
| सिस्टम छोटे, केंद्रित, और अलग से टेस्ट करने में आसान हैं | सिस्टम क्रम और सिस्टम के बीच निहित निर्भरताओं को सावधान प्रबंधन चाहिए |
| नए ऑब्जेक्ट प्रकार रनटाइम पर डेटा में परिभाषित किए जा सकते हैं | संरचनात्मक बदलाव (कंपोनेंट जोड़ना या हटाना) archetype भंडारण में महँगे हो सकते हैं |
| समानांतर निष्पादन के लिए स्वाभाविक फ़िट जब सिस्टम अलग कंपोनेंट छूते हैं | डीबगिंग टूल को बिखरे डेटा से “यह एंटिटी क्या है?” फिर से बनाना होगा |
| आसान सीरियलाइज़ेशन, नेटवर्किंग और रीप्ले, क्योंकि स्टेट सादा डेटा है | ऑब्जेक्ट-ओरिएंटेड डिज़ाइन के आदी डेवलपर के लिए अपरिचित |

केंद्रीय तनाव एक ओर लचीलेपन और प्रदर्शन और दूसरी ओर स्थानीय तर्क के बीच है। ऑब्जेक्ट-ओरिएंटेड डिज़ाइन एक चीज़ के बारे में सब कुछ एक जगह रखता है और उसकी रक्षा करता है; ECS एक चीज़ के डेटा को स्टोर में और उसके व्यवहार को सिस्टम में बिखेरता है ताकि मशीन, और डिज़ाइनर, सभी चीज़ों को एक समान मान सकें। यह तब शानदार फल देता है जब आपके पास कई ऑब्जेक्ट और कई संयोजन हों। जब कम हों तो यह स्पष्टता की लागत लेता है, इसलिए ECS को अपने सिमुलेशन के पैमाने और विविधता के लिए चुनें, डिफ़ॉल्ट आर्किटेक्चर के रूप में नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पुनरावृत्ति-भारी वर्कलोड के लिए archetypes, बदलाव के लिए sparse sets को प्राथमिकता दें।** archetype टेबल क्वेरी को तेज़ बनाती हैं लेकिन कंपोनेंट बदलने पर एक एंटिटी को टेबल के बीच ले जाना महँगा है। sparse sets जोड़ और हटाने को सस्ता बनाते हैं लेकिन बहु-कंपोनेंट क्वेरी को बिखेरते हैं।
- **generational IDs उपयोग करें।** इंडेक्स को एक generation काउंटर के साथ जोड़ें ताकि एक नष्ट एंटिटी का पुराना रेफ़रेंस चुपचाप एक पुनर्चक्रित एंटिटी की ओर इशारा न कर सके।
- **संरचनात्मक बदलावों को टालें।** spawns, destroys, और कंपोनेंट जोड़ को सिस्टम के बीच लागू एक कमांड बफ़र में बफ़र करें, जैसा ऊपर `flush` करता है।
- **tag कंपोनेंट उपयोग करें।** `PlayerControlled` या `Frozen` जैसे ख़ाली कंपोनेंट सस्ते मार्कर हैं जो क्वेरी चलाते हैं।
- **क्रम को स्पष्ट बनाएँ।** सिस्टम चरणों (input, simulation, physics, render) को नाम दें और पंजीकरण क्रम पर निर्भर होने के बजाय निर्भरताएँ घोषित करें।
- **प्रोटोटाइप को डेटा के रूप में संग्रहीत करें।** एक “goblin” एक फ़ाइल से लोड किए गए कंपोनेंट का एक टेम्पलेट हो सकता है, [टाइप ऑब्जेक्ट](../टाइप-ऑब्जेक्ट/) पैटर्न से संबंधित, जबकि meshes जैसे साझा अपरिवर्तनीय डेटा को एक [फ़्लाईवेट](../फ़्लाईवेट/) के रूप में रेफ़र किया जाता है।
- **मेमोरी का पुनः उपयोग करें।** एंटिटी ID और कंपोनेंट स्लॉट का पुनर्चक्रण एक [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/) की भूमिका निभाता है।

## ज्ञात उपयोग

- Unity का Entities पैकेज, उसके Data-Oriented Technology Stack (DOTS) का हिस्सा, archetype-आधारित ECS का उपयोग करता है।
- Rust में Bevy गेम इंजन सिस्टम की स्वचालित समानांतर शेड्यूलिंग के साथ एक archetype-आधारित ECS के आसपास बना है।
- EnTT, Minecraft (Bedrock Edition) में उपयोग की जाने वाली एक C++ लाइब्रेरी, sparse-set ECS लागू करती है।
- Flecs archetypes, एंटिटी के बीच संबंधों, और एक क्वेरी भाषा के साथ एक C और C++ ECS है।
- Blizzard ने Timothy Ford की एक GDC 2017 वार्ता में Overwatch के gameplay आर्किटेक्चर को ECS के रूप में वर्णित किया।
- Dungeon Siege के डेटा-संचालित गेम ऑब्जेक्ट सिस्टम पर Scott Bilas की GDC 2002 वार्ता कंपोनेंट दृष्टिकोण का एक प्रभावशाली अग्रदूत है।

## संबंधित पैटर्न

- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जिसे ECS उसके तार्किक अंत तक ले जाता है।
- [टाइप ऑब्जेक्ट](../टाइप-ऑब्जेक्ट/): एंटिटी के प्रकारों को डेटा में परिभाषित करता है, अक्सर कंपोनेंट टेम्पलेट के रूप में।
- [फ़्लाईवेट](../फ़्लाईवेट/): meshes और textures जैसे भारी अपरिवर्तनीय डेटा को एंटिटी के बीच साझा करता है।
- [ऑब्जेक्ट पूल](../ऑब्जेक्ट-पूल/): एंटिटी ID और कंपोनेंट भंडारण का पुनः उपयोग।
- [एक्सटेंशन ऑब्जेक्ट](../एक्सटेंशन-ऑब्जेक्ट/): रनटाइम पर ऑब्जेक्ट से क्षमताएँ जोड़ता है, कंपोनेंट जोड़ने का ऑब्जेक्ट-ओरिएंटेड चचेरा भाई।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): अक्सर विरल इवेंट (एक एंटिटी मर गई) के लिए ECS के साथ उपयोग किया जाता है जिन्हें हर फ़्रेम पोल नहीं किया जाना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, अध्याय “Component” और “Data Locality”। <https://gameprogrammingpatterns.com/component.html> और <https://gameprogrammingpatterns.com/data-locality.html>
- Adam Martin, “Entity Systems are the future of MMOG development”, t-machine.org, 2007। <http://t-machine.org/index.php/2007/09/03/entity-systems-are-the-future-of-mmog-development-part-1/>
- Scott Bilas, “A Data-Driven Game Object System”, Game Developers Conference, 2002।
- Timothy Ford, “Overwatch Gameplay Architecture and Netcode”, Game Developers Conference, 2017। <https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and>
- Richard Fabian, *Data-Oriented Design*, 2018। <https://www.dataorienteddesign.com/dodbook/>
- Mike Acton, “Data-Oriented Design and C++”, CppCon, 2014।
- Unity Technologies, Unity Entities पैकेज दस्तावेज़ीकरण। <https://docs.unity3d.com/Packages/com.unity.entities@1.0/manual/index.html>
- Michele Caini, EnTT, GitHub। <https://github.com/skypjack/entt>
- Wikipedia, “Entity component system”। <https://en.wikipedia.org/wiki/Entity_component_system>
