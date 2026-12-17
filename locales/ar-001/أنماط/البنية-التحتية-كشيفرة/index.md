---
title: البنية التحتية كشيفرة
slug: البنية-التحتية-كشيفرة
category: devops
kind: pattern
summary: عرّف الخوادم، والشبكات، والخدمات السحابية في ملفات مصدر تحت التحكم بالإصدارات تطبّقها الأدوات آليًا، بدلًا من ضبطها يدويًا.
aliases:
  - البنية التحتية كشيفرة
  - IaC
  - البنية التحتية القابلة للبرمجة
  - Infrastructure as Code
  - Programmable Infrastructure
tags:
  - devops
  - automation
  - cloud
  - configuration-management
related:
  - البنية-التحتية-غير-القابلة-للتغيير
  - gitops
  - السياسة-كشيفرة
  - خادم-العنقاء
  - خادم-ندفة-الثلج
  - خط-أنابيب-النشر
  - التهيئة-الخارجية
  - طوابع-النشر
---
# البنية التحتية كشيفرة

## ملخص

البنية التحتية كود (IaC) تعني وصف خوادمك، وشبكاتك، وقواعد بياناتك، وطوابيرك، وصلاحياتك في ملفات مصدر، والاحتفاظ بتلك الملفات في التحكم بالإصدارات، وترك أداة تنشئ البنية التحتية الحقيقية وتغيّرها لتطابقها. تحصل التعريفات على المعاملة نفسها التي يحصل عليها كود التطبيق: المراجعة، والاختبار، والتسليم الآلي. وتتوقف وحدة التحكم وجلسة SSH عن كونهما طريقة تغيير الإنتاج.

## أسماء أخرى

IaC. ويتحدث Kief Morris وآخرون أيضًا عن «البنية التحتية القابلة للبرمجة» أو «البنية التحتية برمجيات» حين تُكتب التعريفات بلغة عامة الغرض.

## الغرض

جعل البنية التحتية قابلة لإعادة الإنتاج، وقابلة للمراجعة، وقابلة للتكرار بتحويلها إلى نص تنفذه الآلات، حتى يمكن إعادة بناء أي بيئة من تعريفها ويُسجّل كل تغيير.

## المشكلة

تخيّل فريقًا يشغّل خدمة طلبات عبر ثلاث بيئات: التطوير، والتجهيز، والإنتاج. بُنيت كلٌّ منها يدويًا على مدى سنتين. أنشأ أحدهم قاعدة بيانات الإنتاج عبر وحدة التحكم السحابية بحجم نسخة أكبر واستعادة نقطة زمنية مشغلة. وحصل التجهيز على نسخة أصغر ولا أحد يتذكر هل النسخ الاحتياطية مشغلة. ورُفعت مهلة الرؤية لطابور في الإنتاج أثناء حادث ولم تُدوّن أبدًا. وأُضيفت قواعد جدار الحماية تذكرة تذكرة.

الآن تطلب جهة تنظيمية من الفريق إقامة الحزمة نفسها في منطقة ثانية. لا أحد يستطيع قول ما هي «الحزمة نفسها» بالضبط. المواصفة الوحيدة النظام الجاري، وقراءتها عائدة من وحدة التحكم بطيئة ومعرّضة للخطأ. وحين تفشل علة في التجهيز في التكرار، يشك الفريق في فروق البيئة لكنه لا يستطيع سردها. وحين يحذف مهندس مبتدئ مجموعة أمان بالخطأ، يعتمد التعافي على ذاكرة أحدهم.

أصبحت كل من تلك البيئات [خادم ندفة الثلج](../خادم-ندفة-الثلج/) على مستوى حساب كامل: فريدة، وهشة، ومستحيلة الإعادة بثقة. والسبب الجذري أن مصدر الحقيقة النظام الحي، والنظام الحي لا يشرح نفسه.

## السياق والقوى المؤثرة

- **تُنشأ الموارد السحابية باستدعاءات واجهات برمجية.** إن استطاع إنسان نقر زر لإنشاء قاعدة بيانات، يستطيع برنامج إجراء الاستدعاء نفسه، أسرع وأكثر اتساقًا.
- **ينبغي أن تتطابق البيئات.** الاختبارات في التجهيز جيدة بقدر شبه التجهيز بالإنتاج فقط.
- **يحتاج التغيير أثر تدقيق.** تريد فرق الأمان والامتثال معرفة من غيّر ماذا، ومتى، ولماذا.
- **العمل اليدوي لا يتدرج.** عشر خدمات في ثلاث بيئات عبر منطقتين ستون حزمة؛ وفعل ذلك يدويًا يضمن الانجراف.
- **يجب أن يكون التعافي سريعًا.** بعد انقطاع أو حساب مفقود، إعادة البناء من تعريف أسرع بكثير من إعادة البناء من الذاكرة.
- **للبنية التحتية حالة.** تحمل قواعد البيانات بيانات وتُشار أسماء DNS في أماكن أخرى، فلا يكون «احذف وأعد الإنشاء» مقبولًا دائمًا. ويجب أن تحسب الأدوات تغييرات حذرة تدريجية.
- **قد تتعفن التعريفات أيضًا.** ينجرف الكود الذي لا يشغّله أحد بانتظام عن الواقع تمامًا كما تفعل الويكيات.

## الحل

اكتب البنية التحتية المرغوبة ملفات تعريف واجعل أداة مسؤولة عن تقريب البيئة الحقيقية نحوها. والتعريفات عادةً [تصريحية](https://en.wikipedia.org/wiki/Declarative_programming): تذكر أنه ينبغي أن يوجد طابور بطابور رسائل ميتة وحد خمس إعادات محاولة، لا تسلسل استدعاءات الواجهة البرمجية لإنشائه. تقارن الأداة التعريف بما هو موجود، وتنتج خطة من الإنشاءات، والتحديثات، والحذوفات، وتطبّق تلك الخطة. وينبغي ألا يغير تطبيق التعريف نفسه مرتين شيئًا في المرة الثانية؛ تلك الخاصية هي [عدم التكرار](https://en.wikipedia.org/wiki/Idempotence)، وهي ما يجعل إعادة التطبيق آمنة.

ثم عامل تلك الملفات مثل أي كود آخر. احتفظ بها في [التحكم بالإصدارات](https://en.wikipedia.org/wiki/Version_control). وراجع التغييرات في طلبات السحب، مع إرفاق الخطة المولّدة. وشغّل فحوصًا آلية. وسلّمها عبر [خط أنابيب النشر](../خط-أنابيب-النشر/)، مرقيًا التغيير نفسه من التطوير إلى التجهيز إلى الإنتاج. واجعل الفروق بين البيئات (أحجام النسخ، وأعداد النسخ المتماثلة، وأسماء النطاقات) معاملات صريحة، حتى يكون كل شيء آخر متطابقًا بالبناء.

المشاركون:

- **ملفات التعريف**: مصدر الحقيقة، مكتوبة بلغة خاصة بالنطاق (HCL في Terraform، وAzure Bicep، وقوالب CloudFormation) أو بلغة عامة الغرض (AWS CDK، وPulumi).
- **معاملات البيئة**: المجموعة الصغيرة الصريحة من القيم التي تختلف مشروعًا بين البيئات.
- **أداة التجهيز**: تقرأ التعريفات، وتقرأ الحالة الحالية، وتحسب خطة، وتطبّقها عبر الواجهة البرمجية للمزوّد.
- **سجل الحالة**: ما تعتقد الأداة أنه موجود، إما ملف حالة تحتفظ به الأداة أو سجل المزوّد الخاص، يُستخدم لحساب الفروق.
- **الخط**: يشغّل التحقق، والاختبارات، والخطط مع كل تغيير، ويطبّق التغييرات الموافق عليها.
- **التحكم بالإصدارات**: تاريخ كل تغيير والمكان الذي تحدث فيه المراجعة.

## البنية

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Repo[(Version control)]
    Repo --> Pipeline[Pipeline: validate, test, plan]
    Pipeline -->|plan for review| Reviewer[Reviewer]
    Reviewer -->|approve| Apply[Apply plan]
    State[(State record)] --> Pipeline
    Apply -->|API calls| Cloud[Cloud environment]
    Apply --> State
    Cloud -->|current state| Pipeline
```

يغيّر مهندس تعريفًا ويفتح طلب سحب. يتحقق الخط من الصياغة، ويشغّل اختبارات الوحدات مقابل التعريفات المركّبة، ويحسب خطة بمقارنة الحالة المرغوبة بالحالة المسجلة والفعلية. ويقرأ المراجعون الكود والخطة معًا، وهذا مهم لأن تغييرًا من سطر واحد قد يقتضي استبدال قاعدة بيانات. وحالما يُوافق عليه، يطبّق الخط الخطة عبر الواجهة البرمجية للمزوّد ويحدّث سجل الحالة. ولا يحتاج أحد صلاحية كتابة في وحدة التحكم على الإنتاج للعمل الروتيني.

## مثال

يستخدم هذا المثال AWS Cloud Development Kit (CDK)، الذي يدعك تكتب التعريفات بـTypeScript. وتنطبق الأفكار نفسها على Terraform، أو Pulumi، أو Bicep. تعرّف الحزمة خدمة معالجة طلبات: جدولًا، وطابورًا بطابور رسائل ميتة، ودالة، مع فروق البيئة ملتقطة في كائن إعدادات منمّط واحد.

```typescript
import { App, CfnOutput, Duration, RemovalPolicy, Stack, Tags, type StackProps } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

export interface OrdersSettings {
  stage: "dev" | "staging" | "prod";
  handlerMemoryMb: number;
  maxReceiveCount: number;
  retainData: boolean;
}

export interface OrdersStackProps extends StackProps {
  settings: OrdersSettings;
}

export class OrdersStack extends Stack {
  constructor(scope: Construct, id: string, props: OrdersStackProps) {
    super(scope, id, props);
    const { settings } = props;

    const orders = new dynamodb.Table(this, "Orders", {
      partitionKey: { name: "orderId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: settings.retainData ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    const deadLetters = new sqs.Queue(this, "OrderEventsDlq", {
      retentionPeriod: Duration.days(14),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
    });

    const events = new sqs.Queue(this, "OrderEvents", {
      visibilityTimeout: Duration.seconds(60),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      deadLetterQueue: { queue: deadLetters, maxReceiveCount: settings.maxReceiveCount },
    });

    const handler = new lambda.Function(this, "PlaceOrder", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("dist/place-order"),
      memorySize: settings.handlerMemoryMb,
      timeout: Duration.seconds(10),
      environment: {
        ORDERS_TABLE: orders.tableName,
        ORDER_EVENTS_QUEUE_URL: events.queueUrl,
      },
    });

    // Least privilege, expressed in code instead of a hand-edited policy.
    orders.grantReadWriteData(handler);
    events.grantSendMessages(handler);

    Tags.of(this).add("service", "orders");
    Tags.of(this).add("stage", settings.stage);
    new CfnOutput(this, "OrderEventsQueueUrl", { value: events.queueUrl });
  }
}

// The only differences between environments live here, in one reviewed place.
const environments: Record<OrdersSettings["stage"], OrdersSettings> = {
  dev: { stage: "dev", handlerMemoryMb: 256, maxReceiveCount: 3, retainData: false },
  staging: { stage: "staging", handlerMemoryMb: 512, maxReceiveCount: 5, retainData: false },
  prod: { stage: "prod", handlerMemoryMb: 1024, maxReceiveCount: 5, retainData: true },
};

const app = new App();
for (const settings of Object.values(environments)) {
  new OrdersStack(app, `orders-${settings.stage}`, {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "eu-west-1" },
    settings,
  });
}
```

لأن التعريف كود عادي، تستطيع اختباره وحدويًا قبل أن يلمس أي شيء السحابة. تستخدم هذه الاختبارات مكتبة تأكيدات CDK لفحص القالب المركّب.

```typescript
import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { OrdersStack } from "./orders-stack";

function synth(stage: "dev" | "prod"): Template {
  const app = new App();
  const stack = new OrdersStack(app, `test-${stage}`, {
    settings: { stage, handlerMemoryMb: 256, maxReceiveCount: 5, retainData: stage === "prod" },
  });
  return Template.fromStack(stack);
}

describe("OrdersStack", () => {
  it("routes poison messages to a dead-letter queue", () => {
    synth("dev").resourceCountIs("AWS::SQS::Queue", 2);
  });

  it("never deletes production order data when the stack is removed", () => {
    const tables = synth("prod").findResources("AWS::DynamoDB::Table");
    for (const table of Object.values(tables)) {
      expect(table.DeletionPolicy).toBe("Retain");
    }
  });
});
```

في الخط، ينتج `cdk diff` الخطة للمراجعة ويطبّقها `cdk deploy`. وتصبح إقامة الحزمة في منطقة ثانية تغييرًا من سطر واحد لقيمة `env`، يُراجع مثل أي تغيير آخر.

## متى تستخدمه

- تعمل على منصة سحابية أو افتراضية تُنشأ فيها البنية التحتية عبر واجهات برمجية.
- تحتاج أكثر من بيئة، أو أكثر من نسخة من بيئة، ويجب أن تتطابق.
- يحتاج المدققون، أو فرق الأمان، أو مراجعات حوادثك الخاصة تاريخًا لتغييرات البنية التحتية.
- تريد التعافي من فقد بيئة، أو حساب، أو منطقة بإعادة البناء بدلًا من إعادة التركيب.
- تتشارك عدة فرق منصة وتحتاج طريقة قابلة للمراجعة لطلب التغييرات وإجرائها.

## متى لا تستخدمه

- لتجربة لمرة واحدة ستحذفها خلال الساعة. النقر أسرع، ما دامت تُحذف فعلًا.
- للموارد التي لا تستطيع أدواتك إدارتها جيدًا (بعض الأجهزة القديمة، أو التراخيص، أو العتاد)، حيث يكون [دليل التشغيل](../دليل-التشغيل/) موثّق أصدق من سكربت نصف عامل.
- حين لن يشغّل أحد الكود بانتظام. التعريف المطبق آخر مرة قبل سنة مستند تاريخي، لا بنية تحتية كود.
- بديلًا عن فهم المنصة. الكود الذي يغلّف تصميم شبكة مفهومًا خطأً يعيد إنتاج سوء الفهم بأمانة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| البيئات قابلة لإعادة الإنتاج ومتسقة بالبناء | جهد مسبق لتعلم الأدوات وتقنين الممتلكات القائمة |
| يُراجع كل تغيير ويُسجّل في التحكم بالإصدارات | تضيف ملفات الحالة والانجراف أنماط إخفاق خاصة بها |
| التعافي يعني إعادة تشغيل الكود بدلًا من استذكار الخطوات | قد يكسر تغيير سيئ الآن بيئات كثيرة بسرعة |
| يلتقط الاختبار والتحليل الساكن الأخطاء قبل شحنها | قد تخفي الخطط استبدالات مدمرة خلف فروق بريئة |
| توثّق التعريفات النظام بدقة | تتسرب التجريدات فوق المزوّدين، وتتطلب ترقيات الأدوات عملًا |

التوتر المحوري بين سرعة تغيير واحد وأمان كل التغييرات. تحرير إعداد في وحدة التحكم يستغرق ثلاثين ثانية؛ وكتابة الكود، ومراجعته، وتطبيقه تستغرق أطول. ويأتي العائد من المرة الثانية، والعاشرة، والمئة، ومن الحوادث التي لا تحدث أبدًا لأن التغيير رُوجع وأمكن إعادة بناء البيئة. ولا تحصل الفرق على الفائدة إلا حين تلتزم بالكامل: إن بقيت تعديلات وحدة التحكم خارج النطاق طبيعية، يتباعد الكود والعالم، ويصبح الكود عبئًا لأن الناس يثقون به بينما يكذب.

## ملاحظات التنفيذ

- **اكتشف الانجراف.** شغّل خطة وفق جدول وأنذر حين لا تكون فارغة. يعني الفرق غير المتوقع أن أحدًا غيّر العالم خارج الكود. ويأخذ [GitOps](../gitops/) هذا أبعد بحلقة توفيق مستمرة.
- **اقرأ الخطط بعناية.** تفرض بعض تغييرات الخصائص استبدال مورد. اجعل استبدالات الموارد ذات الحالة (قواعد البيانات، والحاويات، ومناطق DNS) تُفشل الخط ما لم يُسمح بها صراحة، ويُفضّل عبر [السياسة كشيفرة](../السياسة-كشيفرة/).
- **أبقِ الحزم صغيرة.** قسّم التعريفات حسب دورة الحياة والملكية: نادرًا ما تتغير الشبكات، وتتغير موارد التطبيق يوميًا. تعطي الحزم الصغيرة نطاق انفجار صغيرًا وخططًا سريعة.
- **احمِ الحالة.** إن احتفظت أداتك بملف حالة، خزّنه بعيدًا بقفل، وتشفير، وإصدارات. ولا تودعه أبدًا في المستودع؛ قد يحتوي أسرارًا.
- **أبقِ الأسرار خارج التعريفات.** أشر إلى مخزن أسرار بدلًا من ذلك؛ انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **اختر التصريحي حيث تستطيع.** السكربتات الأمرية التي تستدعي الواجهات البرمجية بالتسلسل بنية تحتية كود بالمعنى الضيق، لكنها نادرًا ما تعالج «موجود أصلًا» أو «منشأ جزئيًا» جيدًا.
- **اقرنه بالثبات.** تصف البنية التحتية كود البنية التحتية؛ ويقرر [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/) أن الخوادم المبنية منها تُستبدل بدلًا من تعديلها.
- **اختبر على عدة مستويات.** اختبارات الوحدات على القوالب المركّبة سريعة. واختبارات التكامل التي تنشئ بيئة قصيرة العمر وتشغّل اختبارات دخان أبطأ وتلتقط مفاجآت خاصة بالمزوّد.

## استخدامات معروفة

- يستخدم HashiCorp Terraform وتفريعه مفتوح المصدر OpenTofu تعريفات HCL بسير عمل خطة وتطبيق عبر مزوّدين كثيرين.
- يعرّف AWS CloudFormation وAWS CDK موارد AWS؛ ويركّب CDK قوالب CloudFormation من TypeScript ولغات أخرى.
- تفعل قوالب Azure Resource Manager وBicep الشيء نفسه لـAzure.
- يدعك Pulumi تكتب التعريفات بـTypeScript، وPython، وGo، ولغات .NET.
- تطبّق أدوات إدارة الإعدادات مثل Ansible، وChef، وPuppet إعدادات معرّفة بالكود على الخوادم، وهي النصف الأقدم من عائلة البنية التحتية كود.

## أنماط ذات صلة

- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): يبني على البنية التحتية كود باستبدال الخوادم بدلًا من تغييرها في المكان.
- [خادم العنقاء](../خادم-العنقاء/): يستخدم البنية التحتية كود لإعادة بناء الخوادم بانتظام، مثبتًا اكتمال التعريفات.
- [GitOps](../gitops/): نموذج تشغيل محدد للبنية التحتية كود يسحب فيه وكلاء الحالة المرغوبة من Git ويوفقونها باستمرار.
- [السياسة كشيفرة](../السياسة-كشيفرة/): قواعد آلية تفحص تغييرات البنية التحتية كود قبل تطبيقها.
- [خادم ندفة الثلج](../خادم-ندفة-الثلج/): النمط المضاد الذي توجد البنية التحتية كود لمنعه.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): آلية تسليم تغييرات البنية التحتية، كما لتغييرات التطبيق.
- [طوابع النشر](../طوابع-النشر/): تجعل البنية التحتية كود ختم نسخ متطابقة من حزمة عمليًا.
- [التهيئة الخارجية](../التهيئة-الخارجية/): النظير على جانب التطبيق، يبقي فروق البيئة خارج البناء.

## المراجع وقراءات إضافية

- Kief Morris، *Infrastructure as Code: Dynamic Systems for the Cloud Age*، الطبعة الثانية، O'Reilly Media، 2020. المعالجة المرجعية بطول كتاب.
- Martin Fowler، «InfrastructureAsCode»، martinfowler.com، 2016. <https://martinfowler.com/bliki/InfrastructureAsCode.html>
- Martin Fowler، «SnowflakeServer»، martinfowler.com، 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. يغطي الفصل 11 إدارة البنية التحتية والبيئات. <https://martinfowler.com/books/continuousDelivery.html>
- Microsoft، «What is infrastructure as code (IaC)?»، Microsoft Learn. <https://learn.microsoft.com/en-us/devops/deliver/what-is-infrastructure-as-code>
- AWS، «What is the AWS CDK?»، AWS Cloud Development Kit Developer Guide. <https://docs.aws.amazon.com/cdk/v2/guide/home.html>
- HashiCorp، توثيق Terraform. <https://developer.hashicorp.com/terraform/docs>
- Gene Kim وJez Humble وPatrick Debois وJohn Willis وNicole Forsgren، *The DevOps Handbook*، الطبعة الثانية، IT Revolution، 2021. <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- ويكيبيديا، «Infrastructure as code». <https://en.wikipedia.org/wiki/Infrastructure_as_code>
