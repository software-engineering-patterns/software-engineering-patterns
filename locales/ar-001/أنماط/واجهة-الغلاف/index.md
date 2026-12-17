---
title: واجهة الغلاف
slug: واجهة-الغلاف
category: object-oriented-design
kind: pattern
summary: غلّف واجهة برمجية منخفضة المستوى قائمة على الدوال (مثل استدعاءات نظام التشغيل) داخل أصناف صغيرة متماسكة آمنة الأنواع تدير المقابض والأخطاء والتنظيف نيابة عنك.
aliases:
  - واجهة الغلاف
  - Wrapper Facade
tags:
  - posa
  - encapsulation
  - portability
  - resource-management
related:
  - الواجهة
  - المحوّل
  - البوابة
  - الوكيل
  - إخفاء-المعلومات
  - طبقة-مكافحة-الفساد
  - الوحدة-النمطية
---
# واجهة الغلاف

## ملخص

تأخذ واجهة الغلاف واجهة برمجية منخفضة المستوى غير كائنية التوجه (استدعاءات نظام تشغيل خام، أو مكتبة C، أو ربط أصيل بمقابض عددية ورموز أخطاء) وتغلّف الدوال المترابطة والبيانات التي تتشاركها في صنف صغير بواجهة آمنة الأنواع. يملك الصنف المقبض، ويحوّل رموز الأخطاء إلى استثناءات، ويضمن التنظيف. وبخلاف [الواجهة](../الواجهة/) الكلاسيكية، لا تخفي نظامًا فرعيًا كبيرًا خلف آخر أبسط؛ بل تمنح عنقودًا واحدًا من الدوال البدائية جلدًا آمنًا ومحمولًا على شكل كائن، طريقة مقابل طريقة. ويأتي النمط من *Pattern-Oriented Software Architecture, Volume 2* (POSA2) وطقم أدوات ACE (ADAPTIVE Communication Environment)، حيث تشكّل واجهات الغلاف للمقابس والخيوط والأقفال المتبادلة والملفات الطبقة السفلى من إطار العمل.

## الغرض

تغليف الدوال والبيانات التي توفّرها واجهة برمجية موجودة غير كائنية التوجه داخل واجهات أصناف كائنية التوجه أكثر إيجازًا ومتانة وقابلية للحمل والصيانة وتماسكًا.

## المشكلة

تخيّل خدمة مستودع تحتفظ بيومية إلحاقية فقط لحركات المخزون على القرص المحلي، حتى تعيد بناء حالتها بعد انهيار. وللمتانة تستخدم واجهة الملفات منخفضة المستوى القائمة على الواصفات في Node.js: تعيد `openSync` عددًا صحيحًا، وتأخذ `writeSync` ذلك العدد، وتفرغه `fsyncSync`، وتحرّره `closeSync`.

كُتبت النسخة الأولى مضمّنة في ثلاثة أماكن: مسجّل الحركات، ومهمة الضغط الليلية، وأداة دعم تعيد تشغيل اليومية. يفتح كلٌّ منها الملف بسلسلة أعلام مختلفة قليلًا (`"a"` و`"a+"` و`"as"`)، وينسى أحدها `fsync`، فيُفقد انقطاع الكهرباء الثواني القليلة الأخيرة من الحركات. وتسرّب مهمة الضغط واصفًا كلما رمت عملية كتابة استثناءً، لأن استدعاء `closeSync` يقع بعد الكتابة لا في `finally`. وبعد أسابيع قليلة في الإنتاج تبلغ العملية حد الملفات المفتوحة في نظام التشغيل وتنهار في الثالثة فجرًا.

لم يكن أي استدعاء منفرد خاطئًا. المشكلة أن الواجهة البرمجية تسلّمك عددًا صحيحًا عاريًا وقائمة قواعد («أغلق دائمًا»، و«نفّذ fsync قبل الإقرار»، و«قد تكون الكتابة جزئية»، و«هذه الأعلام تعني هذه الأشياء») وتثق بأن كل مستدعٍ سيتبعها. والأعداد الصحيحة لا تعرف أنها واصفات ملفات، ولا يستطيع المترجم تمييز واصف من عدد بايتات، ولا شيء يربط التنظيف بالاكتساب. وعلى منصات أخرى تختلف القواعد مرة أخرى، ما يجعل كل استخدام مضمّن خطأ قابلية حمل ينتظر الوقوع.

## السياق والقوى المؤثرة

- **الواجهات البرمجية منخفضة المستوى قوية ولا ترحم.** تكشف بالضبط ما يقدّمه نظام التشغيل أو المكتبة، بما في ذلك كل طريقة لإساءة استخدامه.
- **المقابض بلا أنواع.** واصف الملف والمقبس والإشارة كلها أعداد صحيحة؛ وخلطها يُترجم دون مشكلة.
- **تصل الأخطاء بطرق غير متسقة.** رموز إرجاع، أو قيم `errno`، أو نتائج حارسة، أو استثناءات برموز خاصة بالمنصة.
- **يجب ضمان التنظيف.** المقابض المسرّبة غير مرئية حتى يُبلغ حد، ثم كارثية.
- **قابلية الحمل.** للمفهوم نفسه (ملف، أو قفل متبادل، أو مقبس) استدعاءات مختلفة على منصات مختلفة.
- **الكفاءة.** يجب ألا يضيف التغليف كلفة ذات معنى؛ فهذه الاستدعاءات كثيرًا ما تكون على مسارات ساخنة.
- **ما زلت تحتاج إلى القوة.** إخفاء الواجهة منخفضة المستوى بالكامل يجعل الاستخدامات المتقدمة مستحيلة.

## الحل

لكل مجموعة متماسكة من الدوال منخفضة المستوى التي تعمل على النوع نفسه من المقابض، اكتب صنفًا. يحمل الصنف المقبض حالةً خاصة، ويكشف طريقة لكل عملية ذات معنى، ويترجم الأخطاء إلى استثناءات (أو أنواع نتائج) في مكان واحد، ويربط تحرير المقبض بعمر الكائن. وأبقِ الغلاف رقيقًا: أجسام الطرق قصيرة، وأغلبها استدعاءات تمرير، حتى يضيف الغلاف أمانًا لا سياسة.

المشاركون هم:

- **الدوال**: الواجهة البرمجية منخفضة المستوى الموجودة، مثل `open` و`write` و`fsync` و`close`.
- **واجهة الغلاف**: صنف أو أكثر يغلّف كلٌّ منها مجموعة من الدوال المترابطة والمقبض الذي تتشاركه. وتمرر طرقها إلى الدوال، وتفحص النتائج، وتدير المقبض.
- **العميل**: شيفرة التطبيق التي تستخدم واجهة الغلاف بدلًا من الدوال الخام.

يسرد POSA2 عدة أنشطة تطبيق تجعل النمط يعمل: اجمع الدوال في أصناف متماسكة، واختر آلية معالجة أخطاء، وعرّف الأنواع التي تتركها الواجهة منخفضة المستوى ضمنية، وقرّر أي مخارج منخفضة المستوى تحتفظ بها. وفي اللغات ذات التنظيف الحتمي يعني هذا أيضًا تطبيق أسلوب [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/) (RAII)؛ وتقترب TypeScript منه بإدارة الموارد الصريحة (تصريحات `using` و`Symbol.dispose`)، المقدّمة في TypeScript 5.2.

## البنية

```mermaid
classDiagram
    class JournalFile {
        -fd: number
        -closed: boolean
        +openForAppend(path, options)$ JournalFile
        +append(data) void
        +sync() void
        +size() number
        +close() void
        +[Symbol.dispose]() void
    }
    class FileSystemError {
        +code: string
        +path: string
        +operation: string
    }
    class fs {
        <<low-level API>>
        +openSync(path, flags) number
        +writeSync(fd, buffer, offset, length) number
        +fsyncSync(fd) void
        +fstatSync(fd) Stats
        +closeSync(fd) void
    }
    class MovementRecorder {
        +record(movement) void
    }
    MovementRecorder ..> JournalFile : uses
    JournalFile ..> fs : forwards to
    JournalFile ..> FileSystemError : throws
```

لا يرى العملاء مثل مسجّل الحركات إلا `JournalFile`. وتمرر كل طريقة من طرقه إلى استدعاء أو اثنين منخفضي المستوى، وتفحص النتيجة، وترمي `FileSystemError` موحدًا عند الإخفاق. ولا يغادر الواصف الصنف أبدًا، فلا يمكن خلطه بعدد صحيح آخر، أو استخدامه بعد الإغلاق، أو تسريبه.

## مثال

تغلّف واجهة الغلاف أدناه خمس دوال قائمة على الواصفات من وحدة `node:fs` في Node.js. وتعالج الكتابات الجزئية، وتجعل اختيارات الأعلام صريحة عبر كائن خيارات محدد الأنواع، وتحوّل الأخطاء مرة واحدة، وتدعم `using` فيُحرَّر الواصف دائمًا.

```typescript
import { openSync, writeSync, fsyncSync, fstatSync, closeSync, constants } from "node:fs";

const { O_WRONLY, O_APPEND, O_CREAT, O_SYNC } = constants;

export class FileSystemError extends Error {
  constructor(
    readonly operation: string,
    readonly path: string,
    readonly code: string,
    cause: unknown,
  ) {
    super(`${operation} failed for ${path}: ${code}`, { cause });
    this.name = "FileSystemError";
  }
}

export interface AppendOptions {
  /** Flush every write to stable storage before returning. */
  durable: boolean;
  /** Create the file if it does not exist. */
  create: boolean;
}

export class JournalFile implements Disposable {
  private closed = false;

  private constructor(private readonly fd: number, readonly path: string) {}

  static openForAppend(path: string, options: AppendOptions): JournalFile {
    // Bit flags replace the error-prone string modes; O_SYNC is POSIX-specific.
    const flags = O_WRONLY | O_APPEND | (options.create ? O_CREAT : 0) | (options.durable ? O_SYNC : 0);
    const fd = JournalFile.call("open", path, () => openSync(path, flags, 0o640));
    return new JournalFile(fd, path);
  }

  append(data: string | Uint8Array): void {
    const buffer = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    let offset = 0;
    while (offset < buffer.length) {
      // writeSync may write fewer bytes than asked; loop until done.
      offset += this.guarded("write", () => writeSync(this.fd, buffer, offset, buffer.length - offset));
    }
  }

  sync(): void {
    this.guarded("fsync", () => fsyncSync(this.fd));
  }

  size(): number {
    return this.guarded("fstat", () => fstatSync(this.fd).size);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    JournalFile.call("close", this.path, () => closeSync(this.fd));
  }

  [Symbol.dispose](): void {
    this.close();
  }

  private guarded<T>(operation: string, fn: () => T): T {
    if (this.closed) throw new FileSystemError(operation, this.path, "EBADF", new Error("file is closed"));
    return JournalFile.call(operation, this.path, fn);
  }

  private static call<T>(operation: string, path: string, fn: () => T): T {
    try {
      return fn();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
      throw new FileSystemError(operation, path, code, error);
    }
  }
}
```

صارت شيفرة العميل تُقرأ كالمجال الذي تخدمه. واختفى عن النظر الواصف، وسلاسل الأعلام، وحلقة الكتابة الجزئية، وترجمة الأخطاء، وتحرّر `using` الملف حتى حين يفلت استثناء:

```typescript
interface StockMovement {
  sku: string;
  delta: number;
  reason: "receipt" | "pick" | "adjustment";
  at: string;
}

export function recordMovements(journalPath: string, movements: readonly StockMovement[]): number {
  using journal = JournalFile.openForAppend(journalPath, { durable: true, create: true });
  for (const movement of movements) {
    journal.append(JSON.stringify(movement) + "\n");
  }
  return journal.size(); // closed automatically when the function exits, even on error
}

try {
  const bytes = recordMovements("/var/lib/warehouse/movements.jsonl", [
    { sku: "PALLET-7", delta: 40, reason: "receipt", at: new Date().toISOString() },
    { sku: "PALLET-7", delta: -3, reason: "pick", at: new Date().toISOString() },
  ]);
  console.log(`journal is now ${bytes} bytes`);
} catch (error) {
  if (error instanceof FileSystemError && error.code === "ENOSPC") {
    alertOperations("Warehouse journal disk is full");
  }
  throw error;
}

declare function alertOperations(message: string): void;
```

يتطلب تصريح `using` الإصدار 5.2 من TypeScript أو ما بعده مع مكتبة `esnext.disposable` (أو إعداد `lib` يتضمنها) وبيئة تشغيل توفّر `Symbol.dispose`، مثل إصدارات Node.js الحديثة. وحيث لا يتوفر ذلك، يعطي `try`/`finally` حول الجسم مع `close()` صريحة الضمان نفسه.

تفصيلان مهمان. أولًا، ما زال هذا رقيقًا: كلٌّ من `append` و`sync` و`size` و`close` يقابل دالة واحدة منخفضة المستوى، فيستطيع أي شخص يعرف الواجهة الأساسية توقع ما يفعله الغلاف. ثانيًا، ليس كائن مجال. لا يعرف شيئًا عن حركات المخزون؛ فذلك ينتمي إلى الشيفرة التي فوقه، حيث تعيش [البوابة](../البوابة/) أغنى أو مستودع.

## متى تستخدمه

- حين تستدعي شيفرتك نظام تشغيل، أو مكتبة C، أو ربطًا أصيلًا يستخدم مقابض خامًا وأعلامًا ورموز أخطاء.
- حين يتكرر التسلسل منخفض المستوى نفسه (افتح، وهيّئ، واستخدم، وحرّر) في عدة أماكن ويظل يُخطأ فيه بشكل خفي.
- حين تحتاج قاعدة شيفرة واحدة إلى العمل على عدة منصات تختلف واجهاتها منخفضة المستوى.
- حين تريد أن تكون تسريبات الموارد مستحيلة بحكم البناء لا بمراجعة الشيفرة.
- حين تبني إطار عمل ينبغي ألا ترى طبقاته العليا مقبضًا خامًا أبدًا، كما يبني ACE مفاعله ومستقبِله فوق أغلفة المقابس والأحداث.

## متى لا تستخدمه

- حين تكون الواجهة البرمجية كائنية التوجه وآمنة أصلًا. فتغليف `FileHandle` القائمة على الوعود في Node.js في صنف آخر بالطرق نفسها يضيف طبقة ولا شيء غيرها.
- حين تريد تبسيط نظام فرعي كامل إلى عمليات قليلة عالية المستوى. فتلك [الواجهة](../الواجهة/)، ويجوز لها إخفاء استدعاءات كثيرة وجمعها.
- حين تحتاج إلى جعل واجهة موجودة تتوافق مع أخرى تتوقعها شيفرتك. فذلك [المحوّل](../المحوّل/).
- حين تريد ترجمة نموذج نظام خارجي إلى لغة مجالك. فتلك [البوابة](../البوابة/) أو [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، اللتان تحملان معنى مجال تتجنبه واجهة الغلاف عن قصد.
- حين تستخدم الاستدعاء منخفض المستوى في مكان واحد بالضبط. فدالة حسنة التعليق تكفي حتى يظهر مستدعٍ ثانٍ.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مقابض آمنة الأنواع؛ وسوء الاستخدام يفشل وقت الترجمة أو بخطأ واضح | طبقة إضافية للتعلم والصيانة |
| تنظيف مضمون عبر عمر الكائن أو `using` | تتخلف الأغلفة عن الواجهة الأساسية حين تضيف ميزات |
| مكان واحد لترجمة الأخطاء ومعالجة الغرائب مثل الكتابات الجزئية | تغري الأغلفة الرقيقة الناس بإضافة سياسة، فتتحول إلى أغلفة سميكة ذات رأي |
| نقل أسهل: لا يتغير إلا الغلاف لكل منصة | إخفاء المقبض قد يمنع الاستخدامات المتقدمة ما لم توفّر مخرجًا |
| تصبح الطبقات العليا أبسط وقابلة للاختبار مقابل واجهة صغيرة | كلفة استدعاء صغيرة، ضئيلة عادةً |

التوتر المحوري بين الأمان والشفافية. كلما فرض الغلاف أكثر (نفّذ fsync دائمًا، وأغلق دائمًا، ولا تكشف الواصف أبدًا)، صار مستخدموه أكثر أمانًا وبساطة، وصار أصعب فعل شيء لم يتوقعه مؤلف الغلاف. أبقِ واجهات الغلاف رقيقة ومتوقعة، واعكس العمليات الأساسية، وادفع السياسة (الاحتفاظ، والصيغ، وإعادة المحاولة) إلى الطبقات التي فوقها.

## ملاحظات التنفيذ

- **اجمع حسب المقبض، لا حسب ملف الترويسة.** صنف واحد لكل نوع مورد (ملف، أو مقبس، أو قفل متبادل، أو عملية) يُبقي كل غلاف متماسكًا.
- **ترجم الأخطاء في دالة واحدة بالضبط.** المساعد الخاص `call` أعلاه هو المكان الوحيد الذي يعرف كيف تبلّغ الواجهة الأساسية عن الإخفاق.
- **اجعل الحالات غير الصالحة غير قابلة للتمثيل.** مُنشئ خاص مع مصنع ساكن يعني أن `JournalFile` تحمل دائمًا واصفًا مفتوحًا حتى تُغلق.
- **اجعل الإغلاق متساوي القوى.** أخطاء الإغلاق المزدوج شائعة؛ والحراسة بعلم تتجنب إغلاق رقم واصف قد يكون نظام التشغيل أعاد استخدامه أصلًا.
- **قدّم مخرجًا بحذر.** إن احتاج المستدعون حقًا إلى المقبض الخام (مثلًا لتمريره إلى مكتبة أصيلة أخرى)، فاكشفه عبر طريقة مسمّاة بوضوح ووثّق المخاطر.
- **لا تخفِ السلوك الحاجب.** إن كانت الاستدعاءات المغلّفة متزامنة، فقل ذلك في الأسماء أو التوثيق؛ ففي Node.js، تحجب استدعاءات الملفات المتزامنة حلقة الأحداث.
- **اختبر بحقن الأعطال.** احقن وحدة منخفضة المستوى مزيفة تعيد كتابات قصيرة، وأخطاء `ENOSPC` وعلى طريقة `EINTR`، لإثبات أن الغلاف يعالجها.

## استخدامات معروفة

- واجهات الغلاف في طقم أدوات ACE (`ACE_SOCK_Stream` و`ACE_Thread_Mutex` و`ACE_Process` وغيرها) فوق استدعاءات نظام POSIX وWin32، التي استخلص منها POSA2 النمط.
- يغلّف صنف `FileHandle` في `fs/promises` في Node.js واصفات الملفات العددية، ويدعم التخلص غير المتزامن في الإصدارات الحديثة، ويبلّغ عن الأخطاء بشكل موحد.
- يغلّف `java.io.FileOutputStream` و`java.net.Socket` في Java واصفات أصيلة ويغلقانها عبر `AutoCloseable`.
- يغلّف `SafeHandle` و`FileStream` في .NET مقابض Win32 وPOSIX مع تحرير مضمون.
- يغلّف `std::thread` و`std::mutex` في المكتبة القياسية لـC++ واجهات الخيوط في المنصات مع RAII.

## أنماط ذات صلة

- [الواجهة](../الواجهة/): تبسّط نظامًا فرعيًا كاملًا؛ أما واجهة الغلاف فتغلّف عنقودًا من الدوال بطريقة لكل دالة تقريبًا وتضيف أمانًا لا تبسيطًا.
- [المحوّل](../المحوّل/): يحوّل واجهة إلى أخرى يتوقعها العميل؛ أما واجهة الغلاف فتنشئ واجهة كائنية حيث لم توجد واحدة.
- [البوابة](../البوابة/): تغلّف موردًا خارجيًا بواجهة بمصطلحات التطبيق؛ وكثيرًا ما تجلس فوق واجهات الغلاف.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تترجم بين نماذج المجال؛ طبقة أسمك بكثير من واجهة الغلاف.
- [الوكيل](../الوكيل/): يحل محل كائن بالواجهة نفسها؛ أما واجهة الغلاف فتغلّف الدوال، لا الكائنات.
- [إخفاء المعلومات](../إخفاء-المعلومات/): يخفي الغلاف تمثيل المقبض وفروق المنصات.
- [الوحدة النمطية](../الوحدة-النمطية/): في اللغات بلا أصناف، يمكن لوحدة بحالة خاصة أن تؤدي دور واجهة الغلاف.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. الوصف القانوني لواجهة الغلاف. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt، «Wrapper Facade: A Structural Pattern for Encapsulating Functions within Classes»، *C++ Report*، 1999.
- Douglas C. Schmidt وStephen D. Huston، *C++ Network Programming, Volume 1: Mastering Complexity with ACE and Patterns*، Addison-Wesley، 2001. يطبّق واجهات الغلاف على المقابس والخيوط والتزامن.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- توثيق Node.js، «File system». <https://nodejs.org/api/fs.html>
- ملاحظات إصدار TypeScript 5.2، «using Declarations and Explicit Resource Management». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- ويكيبيديا، «Resource acquisition is initialization». <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
