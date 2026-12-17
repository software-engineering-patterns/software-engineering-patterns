---
title: نظام الكيان والمكوّن
slug: نظام-الكيان-والمكوّن
category: architecture
kind: pattern
summary: نمذِج المحاكاة معرّفات كيانات عادية، ومكوّنات بيانات فقط ملحقة بها، وأنظمة تشغّل السلوك على كل كيان يحمل مجموعة معينة من المكوّنات.
aliases:
  - نظام الكيان والمكوّن
  - ECS
  - Entity Component System
  - Entity-component-system
tags:
  - game-development
  - data-oriented-design
  - composition
  - performance
related:
  - التركيب-بدلًا-من-الوراثة
  - كائن-النوع
  - وزن-الذبابة
  - مجمّع-الكائنات
  - كائن-الامتداد
  - المراقب
---
# نظام الكيان والمكوّن

## ملخص

يفصل نظام الكيان والمكوّن (ECS) الهوية، والبيانات، والسلوك إلى ثلاثة أشياء متمايزة. الكيان مجرد معرّف. والمكوّنات بنى بيانات عادية ملحقة بالكيانات، مثل `Position`، أو `Velocity`، أو `Health`. والأنظمة دوال تعمل في كل إطار أو نبضة على كل الكيانات التي لها تركيبة معينة من المكوّنات. والنتيجة تركيب مرن دون تسلسلات أصناف هرمية، وبيانات مرتبة بطريقة تستطيع المعالجات الحديثة طحنها بسرعة.

## أسماء أخرى

ECS. ويُسمّى أحيانًا تساهلًا «نظام الكيانات» أو «المعمارية القائمة على المكوّنات»، رغم أن هذين الاسمين يغطيان أيضًا الأسلوب الأقدم الذي تكون فيه المكوّنات كائنات بطرق تحديث خاصة بها.

## الغرض

تمكينك من بناء أنواع كثيرة من كائنات الألعاب أو المحاكاة بجمع قطع بيانات صغيرة قابلة لإعادة الاستخدام، وإبقاء السلوك في عدد صغير من الأنظمة يؤدي كلٌّ منها مهمة واحدة عبر كل الكيانات المعنية، وتخزين البيانات بحيث تستطيع تلك الأنظمة التكرار عليها بكفاءة.

## المشكلة

افترض أنك تبني لعبة حركة بتسلسل هرمي كائني التوجه. تبدأ بـ`GameObject`، ثم `Character extends GameObject`، و`Player extends Character`، و`Enemy extends Character`. ثم يطلب التصميم صندوقًا قابلًا للكسر له صحة لكنه لا يتحرك، وبرجًا يطلق النار لكنه لا يتحرك، وصاروخًا موجهًا يتحرك وينفجر لكن بلا صحة، و«صندوقًا ممسوسًا» يتحرك كعدو وينكسر كصندوق. وكل فكرة جديدة تجبرك على إعادة خلط التسلسل الهرمي أو تكرار الشيفرة، لأن الوراثة لا تستطيع مشاركة السلوك إلا على محور واحد. وسرعان ما يصبح لـ`GameObject` ثلاثون حقلًا اختياريًا وطريقة `update` مليئة بالعلامات. وهذه مشكلة الماسة والكتلة الكلاسيكية التي دفعت استوديوهات الألعاب نحو [التركيب بدلًا من الوراثة](https://en.wikipedia.org/wiki/Composition_over_inheritance).

الإصلاح الأول، وضع كائنات مكوّنات بطرق `update` خاصة داخل كل كائن لعبة، يحل مشكلة النمذجة لكنه يترك أخرى. فمع عشرة آلاف كائن، يستدعي كل إطار عشرة آلاف طريقة `update` افتراضية، تطارد كلٌّ منها مؤشرات إلى مكوّنات مبعثرة عبر الكومة. ويقضي المعالج كثيرًا من وقته منتظرًا الذاكرة، لأن لا شيء مرتب من أجل [محلية المرجع](https://en.wikipedia.org/wiki/Locality_of_reference). فاللعبة بطيئة رغم أن كل تحديث يفعل القليل جدًا.

## السياق والقوى المؤثرة

- **أنواع الكائنات تتضاعف تركيبيًا.** يريد المصممون مزج القدرات بحرية، كثيرًا من ملفات بيانات، دون تغييرات من المبرمجين.
- **الوراثة لا تشارك إلا على محور واحد.** القدرات العابرة (يتحرك، يحترق، يمكن التقاطه) لا تتسع في شجرة.
- **آلاف الكائنات تتحدث كل إطار.** ميزانية 60 إطارًا في الثانية نحو 16 ميلي ثانية لكل شيء.
- **الوصول إلى الذاكرة يهيمن على الأداء.** التكرار على المصفوفات المرصوصة أسرع بكثير من تتبع المؤشرات، بسبب [ذاكرات المعالج المؤقتة](https://en.wikipedia.org/wiki/CPU_cache).
- **كثيرًا ما يمتد السلوك عبر عدة مكوّنات.** تحتاج الحركة إلى الموضع والسرعة؛ ويحتاج الضرر إلى الصحة وتأثير.
- **ترتيب التحديثات مهم.** المدخلات قبل الحركة، والحركة قبل التصادم، والتصادم قبل العرض.

## الحل

قسّم الكائن إلى ثلاثة أدوار وأبقها منفصلة بصرامة.

المشاركون:

- **الكيان**: معرّف فريد، كثيرًا مجرد عدد صحيح (أحيانًا مع عدّاد جيل لاكتشاف المعرّفات القديمة). لا بيانات له ولا سلوك خاص.
- **المكوّن**: سجل بيانات عادي لجانب واحد، مثل الموضع، أو السرعة، أو الصحة، أو الصورة، أو «يتحكم فيه اللاعب». ولا طرق للمكوّنات غير المساعدات التافهة. و«نوع» الكيان ببساطة مجموعة المكوّنات التي لديه.
- **النظام**: دالة تستعلم عن كل الكيانات بمجموعة معينة من المكوّنات وتعالجها. يقرأ نظام الحركة `Velocity` ويكتب `Position` لكل كيان لديه كلاهما. وتعمل الأنظمة بترتيب محدد كل نبضة.
- **العالم** (أو السجل): يملك كل الكيانات وتخزين المكوّنات، ويجيب عن الاستعلامات، ويعالج الإنشاء والإتلاف.

التخزين حيث تختلف تطبيقات ECS أكثر ما تختلف. ففي التصاميم القائمة على الأنماط الأولية (Unity Entities، وBevy، وFlecs)، تُخزَّن الكيانات ذات مجموعة المكوّنات نفسها معًا في جداول بعمود لكل مكوّن، فيمشي الاستعلام على مصفوفات متجاورة. وفي تصاميم المجموعات المتناثرة (EnTT، والمثال أدناه)، لكل نوع مكوّن مصفوفته المرصوصة مع فهرس من الكيان إلى الخانة. وكلاهما يحوّل «حدّث كل الأشياء المتحركة» إلى حلقة محكمة على بيانات مرصوصة، وهذا قلب [التصميم الموجه بالبيانات](https://en.wikipedia.org/wiki/Data-oriented_design).

## البنية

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

تستدعي حلقة اللعبة كل نظام بالترتيب مرة واحدة لكل إطار. ولا تستدعي الأنظمة بعضها بعضًا ولا تحمل حالة كيانات أبدًا؛ بل تقرأ مخازن المكوّنات وتكتب فيها عبر الاستعلامات. وقد لا يكون للكيان 3 إلا `Position` (صندوق ساكن)، فلا يراه نظام الحركة أبدًا، بينما ما زال نظام العرض يرسمه. وإضافة قدرة جديدة تعني إضافة مكوّن، ونظام إن لزم، دون لمس أي «صنف» كيان موجود.

## مثال

يستخدم تطبيق TypeScript هذا تخزين المجموعات المتناثرة ومفاتيح مكوّنات ذات أنواع حتى تكون الاستعلامات مفحوصة الأنواع بالكامل. وتضيف المحركات الحقيقية الأنماط الأولية، واكتشاف التغيير، والجدولة المتوازية، لكن الشكل هو نفسه.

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

هنا لعبة صغيرة مبنية عليه. لاحظ أنه لا يوجد صنف `Player` أو `Slime`؛ كل كيان هو ما تقوله مكوّناته.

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

بضعة أشياء جديرة بالملاحظة. لا `Velocity` للصندوق، فيتخطاه نظام الحركة دون أي فحص `if (canMove)`. والسم مكوّن يُضاف ثم يُزال لاحقًا، ما يغيّر سلوك الكيان وقت التشغيل دون تغيير نوعه. ويُؤجَّل الإتلاف إلى `flush` حتى تستطيع الأنظمة إتلاف الكيانات بأمان في منتصف استعلام. وكل نظام دالة قصيرة مركّزة تستطيع اختبارها ببناء عالم ضئيل بثلاثة كيانات واستدعائها مرة واحدة.

## متى تستخدمه

- حين تبني لعبة أو محاكاة بأنواع كائنات كثيرة تتشارك القدرات بطرق متداخلة غير هرمية.
- حين تتحدث آلاف إلى ملايين الكيانات كل نبضة، ويعتمد الأداء على التكرار على البيانات بكفاءة.
- حين ينبغي أن يستطيع المصممون أو صانعو التعديلات تعريف أنواع كائنات جديدة من البيانات بجمع المكوّنات.
- حين يعمل السلوك طبيعيًا عبر مجموعات من الكائنات (الفيزياء، والذكاء الاصطناعي، والعرض، ونسخ الشبكات) لا داخل كائن واحد.
- حين تريد خطوات محاكاة حتمية مرتبة سهلة التحليل، أو التوازي، أو إعادة التشغيل.

## متى لا تستخدمه

- في تطبيقات الأعمال المبنية حول الطلبات والمعاملات، مثل الطلبات أو الفواتير. فلكائناتها أشكال مستقرة مفهومة جيدًا، و[نموذج النطاق](../نموذج-النطاق/) أو الخدمات العادية تخدم أفضل.
- في الألعاب الصغيرة أو النماذج الأولية بحفنة من أنواع الكائنات. فبضعة أصناف، أو كائنات بمكوّنات كما في [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/)، أبسط.
- في المنطق الموجه بالأحداث في الغالب والمتناثر (لعبة ورق بالأدوار)، حيث يهدر التكرار على كل كيان كل إطار الجهد.
- في الشيفرة التي يجب فرض ثوابتها بالتغليف. فـECS يكشف بيانات المكوّنات عمدًا لكل نظام، فتفقد الكائن حارسًا لحالته.
- حين تعمل داخل محرك نموذجه الرئيسي ليس ECS؛ فمحاربة المحرك تكلّف أكثر مما يوفّره ECS.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تركيب حر للقدرات دون تسلسلات أصناف هرمية | سلوك «الشيء» الواحد منتشر عبر أنظمة كثيرة، ما يجعله أصعب تتبعًا |
| ترتيب بيانات ملائم للذاكرة المؤقتة وحلقات محكمة على مصفوفات مرصوصة | لا تغليف: أي نظام يستطيع تغيير بيانات أي مكوّن |
| الأنظمة صغيرة، ومركّزة، وسهلة الاختبار بمعزل | يحتاج ترتيب الأنظمة والتبعيات الضمنية بينها إلى إدارة حذرة |
| يمكن تعريف أنواع كائنات جديدة في البيانات، وقت التشغيل | التغييرات البنيوية (إضافة المكوّنات أو إزالتها) قد تكون مكلفة في تخزين الأنماط الأولية |
| ملاءمة طبيعية للتنفيذ المتوازي حين تلمس الأنظمة مكوّنات منفصلة | يجب أن تعيد أدوات التصحيح بناء «ما هذا الكيان؟» من بيانات مبعثرة |
| تسلسل، وشبكات، وإعادة تشغيل سهلة، لأن الحالة بيانات عادية | غير مألوف للمطورين المعتادين على التصميم الكائني |

التوتر المحوري بين المرونة والأداء من جهة والاستدلال المحلي من الأخرى. يضع التصميم الكائني كل شيء عن الشيء في مكان واحد ويحرسه؛ ويبعثر ECS بيانات الشيء عبر المخازن وسلوكه عبر الأنظمة حتى تستطيع الآلة، والمصممون، معاملة كل الأشياء بشكل موحد. وهذا يُثمر بسخاء حين تملك كائنات كثيرة وتركيبات كثيرة. ويكلّف وضوحًا حين تملك القليل، فاختر ECS لحجم محاكاتك وتنوعها، لا معماريةً افتراضية.

## ملاحظات التنفيذ

- **فضّل الأنماط الأولية لأحمال العمل كثيفة التكرار، والمجموعات المتناثرة للتبدل.** تجعل جداول الأنماط الأولية الاستعلامات سريعة لكن نقل كيان بين الجداول حين تتغير المكوّنات مكلف. وتجعل المجموعات المتناثرة الإضافة والإزالة رخيصتين لكنها تبعثر الاستعلامات متعددة المكوّنات.
- **استخدم معرّفات بأجيال.** اقرن الفهرس بعدّاد جيل حتى لا يستطيع مرجع قديم إلى كيان متلف الإشارة بصمت إلى كيان معاد تدويره.
- **أجّل التغييرات البنيوية.** خزّن الإنشاءات، والإتلافات، وإضافات المكوّنات مؤقتًا في مخزن أوامر يُطبَّق بين الأنظمة، كما تفعل `flush` أعلاه.
- **استخدم مكوّنات الوسم.** المكوّنات الفارغة مثل `PlayerControlled` أو `Frozen` علامات رخيصة تقود الاستعلامات.
- **اجعل الترتيب صريحًا.** سمِّ مراحل الأنظمة (المدخلات، والمحاكاة، والفيزياء، والعرض) وأعلن التبعيات بدلًا من الاعتماد على ترتيب التسجيل.
- **خزّن النماذج الأولية بيانات.** يمكن أن يكون «العفريت» قالبًا من المكوّنات يُحمّل من ملف، مرتبطًا بنمط [كائن النوع](../كائن-النوع/)، بينما يُشار إلى البيانات المشتركة غير القابلة للتغيير مثل الشبكات ثلاثية الأبعاد بوصفها [وزن الذبابة](../وزن-الذبابة/).
- **أعد استخدام الذاكرة.** إعادة تدوير معرّفات الكيانات وخانات المكوّنات تؤدي دور [مجمّع الكائنات](../مجمّع-الكائنات/).

## استخدامات معروفة

- تستخدم حزمة Entities من Unity، جزء حزمة تقنياتها الموجهة بالبيانات (DOTS)، ECS قائمًا على الأنماط الأولية.
- محرك الألعاب Bevy بلغة Rust مبني حول ECS قائم على الأنماط الأولية بجدولة متوازية تلقائية للأنظمة.
- تطبّق EnTT، مكتبة C++ مستخدمة في Minecraft (إصدار Bedrock)، ECS بالمجموعات المتناثرة.
- Flecs نظام ECS بـC وC++ بأنماط أولية، وعلاقات بين الكيانات، ولغة استعلام.
- وصفت Blizzard معمارية اللعب في Overwatch بأنها ECS في محاضرة GDC 2017 لتيموثي فورد.
- محاضرة سكوت بيلاس في GDC 2002 عن نظام كائنات اللعبة الموجه بالبيانات في Dungeon Siege سلف مؤثر لنهج المكوّنات.

## أنماط ذات صلة

- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الذي يأخذه ECS إلى نهايته المنطقية.
- [كائن النوع](../كائن-النوع/): يعرّف أنواع الكيانات في البيانات، كثيرًا قوالبَ مكوّنات.
- [وزن الذبابة](../وزن-الذبابة/): يتشارك البيانات الثقيلة غير القابلة للتغيير، مثل الشبكات والقوام، بين الكيانات.
- [مجمّع الكائنات](../مجمّع-الكائنات/): إعادة استخدام معرّفات الكيانات وتخزين المكوّنات.
- [كائن الامتداد](../كائن-الامتداد/): يُلحق القدرات بالكائنات وقت التشغيل، ابن العم الكائني لإضافة المكوّنات.
- [المراقب](../المراقب/): يُستخدم كثيرًا بجانب ECS للأحداث المتناثرة (مات كيان) التي ينبغي ألا تُستطلع كل إطار.

## المراجع وقراءات إضافية

- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، فصلا «Component» و«Data Locality». <https://gameprogrammingpatterns.com/component.html> و<https://gameprogrammingpatterns.com/data-locality.html>
- Adam Martin، «Entity Systems are the future of MMOG development»، t-machine.org، 2007. <http://t-machine.org/index.php/2007/09/03/entity-systems-are-the-future-of-mmog-development-part-1/>
- Scott Bilas، «A Data-Driven Game Object System»، Game Developers Conference، 2002.
- Timothy Ford، «Overwatch Gameplay Architecture and Netcode»، Game Developers Conference، 2017. <https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and>
- Richard Fabian، *Data-Oriented Design*، 2018. <https://www.dataorienteddesign.com/dodbook/>
- Mike Acton، «Data-Oriented Design and C++»، CppCon، 2014.
- Unity Technologies، توثيق حزمة Unity Entities. <https://docs.unity3d.com/Packages/com.unity.entities@1.0/manual/index.html>
- Michele Caini، EnTT، GitHub. <https://github.com/skypjack/entt>
- ويكيبيديا، «Entity component system». <https://en.wikipedia.org/wiki/Entity_component_system>
