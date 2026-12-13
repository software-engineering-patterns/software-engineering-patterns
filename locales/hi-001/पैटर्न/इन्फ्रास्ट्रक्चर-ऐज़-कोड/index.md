---
title: इन्फ्रास्ट्रक्चर ऐज़ कोड
slug: इन्फ्रास्ट्रक्चर-ऐज़-कोड
category: devops
kind: pattern
summary: servers, networks, और cloud सर्विसों को version-नियंत्रित source files में परिभाषित करें जिन्हें उपकरण स्वचालित रूप से लागू करते हैं, उन्हें हाथ से विन्यस्त करने के बजाय।
aliases:
  - इन्फ्रास्ट्रक्चर ऐज़ कोड
  - कोड के रूप में इन्फ्रास्ट्रक्चर
  - आईएसी
  - प्रोग्राम योग्य इन्फ्रास्ट्रक्चर
  - Infrastructure as Code
  - IaC
  - Programmable Infrastructure
tags:
  - devops
  - automation
  - cloud
  - configuration-management
related:
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - gitops
  - पॉलिसी-ऐज़-कोड
  - फ़ीनिक्स-सर्वर
  - स्नोफ़्लेक-सर्वर
  - डिप्लॉयमेंट-पाइपलाइन
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - डिप्लॉयमेंट-स्टैम्प
---
# इन्फ्रास्ट्रक्चर ऐज़ कोड

## सारांश

Infrastructure as Code (IaC) का मतलब है अपने servers, networks, डेटाबेस, queues, और अनुमतियों को source files में वर्णित करना, उन files को version control में रखना, और एक उपकरण को वास्तविक infrastructure को उनसे मेल खाने के लिए बनाने और बदलने देना। परिभाषाओं को application कोड जैसा ही व्यवहार मिलता है: समीक्षा, testing, और स्वचालित delivery। console और SSH session production बदलने का तरीक़ा होना बंद कर देते हैं।

## अन्य नाम

आईएसी (IaC)। Kief Morris और दूसरे भी “programmable infrastructure” या “infrastructure as software” की बात करते हैं जब परिभाषाएँ एक सामान्य-उद्देश्य भाषा में लिखी जाती हैं।

## उद्देश्य

infrastructure को पुनरुत्पादनीय, समीक्षा योग्य, और दोहराने योग्य बनाएँ इसे ऐसे पाठ में बदलकर जिसे machines निष्पादित करती हैं, ताकि कोई भी वातावरण अपनी परिभाषा से फिर से बनाया जा सके और हर बदलाव दर्ज हो।

## समस्या

तीन वातावरणों में एक order सर्विस चलाती एक टीम की कल्पना करें: development, staging, और production। हर एक दो वर्षों में हाथ से बनाया गया। किसी ने cloud console के ज़रिए production डेटाबेस एक बड़े instance आकार और point-in-time recovery चालू करके बनाया। staging को एक छोटा instance मिला और कोई याद नहीं रखता कि backups चालू हैं या नहीं। एक incident के दौरान production में एक queue का visibility timeout बढ़ाया गया और कभी लिखा नहीं गया। firewall नियम एक समय में एक ticket जोड़े गए।

अब एक नियामक टीम से एक दूसरे क्षेत्र में वही stack खड़ा करने को कहता है। कोई ठीक-ठीक नहीं कह सकता कि “वही stack” क्या है। एकमात्र विनिर्देश चलता सिस्टम है, और इसे console से वापस पढ़ना धीमा और त्रुटि-प्रवण है। जब एक staging bug पुनरुत्पादित नहीं होता, टीम को वातावरण अंतरों पर संदेह होता है लेकिन उन्हें सूचीबद्ध नहीं कर सकती। जब एक कनिष्ठ engineer ग़लती से एक security group हटाता है, तो recovery किसी की याददाश्त पर निर्भर है।

उनमें से हर वातावरण एक पूरे खाते के पैमाने पर एक [स्नोफ़्लेक सर्वर](../स्नोफ़्लेक-सर्वर/) बन गया है: अद्वितीय, नाज़ुक, और आत्मविश्वास के साथ फिर से बनाना असंभव। मूल कारण यह है कि सत्य का स्रोत live सिस्टम है, और live सिस्टम ख़ुद को नहीं समझाता।

## संदर्भ और प्रभावी कारक

- **cloud संसाधन API कॉलों द्वारा बनाए जाते हैं।** अगर एक मनुष्य एक डेटाबेस बनाने के लिए एक बटन click कर सकता है, तो एक program वही कॉल कर सकता है, तेज़ी से और अधिक सुसंगत रूप से।
- **वातावरणों को मेल खाना चाहिए।** staging में tests उतने ही अच्छे हैं जितनी staging की production से समानता।
- **बदलाव को एक audit trail चाहिए।** सुरक्षा और अनुपालन टीमें जानना चाहती हैं कि किसने क्या, कब, और क्यों बदला।
- **manual काम पैमाने पर नहीं बढ़ता।** दो क्षेत्रों में तीन वातावरणों में दस सर्विसें साठ stacks हैं; इसे हाथ से करना भटकाव की गारंटी देता है।
- **recovery तेज़ होना चाहिए।** एक outage या एक खोए खाते के बाद, एक परिभाषा से फिर से बनाना याददाश्त से फिर से बनाने से कहीं तेज़ है।
- **infrastructure में state है।** डेटाबेस डेटा रखते हैं और DNS नाम कहीं और संदर्भित होते हैं, इसलिए “हटाएँ और फिर से बनाएँ” हमेशा स्वीकार्य नहीं। tooling को सावधान, क्रमिक बदलाव गणना करने होंगे।
- **परिभाषाएँ भी सड़ सकती हैं।** कोड जिसे कोई नियमित रूप से नहीं चलाता वास्तविकता से वैसे ही भटकता है जैसे wikis।

## समाधान

वांछित infrastructure को परिभाषा files के रूप में लिखें और वास्तविक वातावरण को उनकी ओर अभिसरित करने के लिए एक उपकरण को ज़िम्मेदार बनाएँ। परिभाषाएँ आमतौर पर [declarative](https://en.wikipedia.org/wiki/Declarative_programming) होती हैं: आप बताते हैं कि एक dead-letter queue और एक पाँच-retry सीमा के साथ एक queue मौजूद होनी चाहिए, इसे बनाने के लिए API कॉलों का क्रम नहीं। उपकरण परिभाषा की मौजूद से तुलना करता है, creates, updates, और deletes की एक योजना उत्पन्न करता है, और उस योजना को लागू करता है। एक ही परिभाषा दो बार लागू करने से दूसरी बार कुछ नहीं बदलना चाहिए; वह गुण [idempotence](https://en.wikipedia.org/wiki/Idempotence) है, और यही फिर से लागू करना सुरक्षित बनाता है।

फिर उन files को किसी भी दूसरे कोड की तरह मानें। उन्हें [version control](https://en.wikipedia.org/wiki/Version_control) में रखें। pull requests में बदलावों की समीक्षा करें, उत्पन्न योजना संलग्न करके। स्वचालित जाँचें चलाएँ। उन्हें एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) के ज़रिए deliver करें, वही बदलाव development से staging से production तक promote करते हुए। वातावरणों के बीच अंतरों (instance आकार, replica गिनतियाँ, domain नाम) को स्पष्ट रूप से parameterize करें, ताकि बाक़ी सब कुछ निर्माण से एक जैसा हो।

प्रतिभागी हैं:

- **Definition files**: सत्य का स्रोत, एक domain-विशिष्ट भाषा (Terraform का HCL, Azure Bicep, CloudFormation templates) या एक सामान्य-उद्देश्य भाषा (AWS CDK, Pulumi) में लिखा।
- **Environment parameters**: मानों का छोटा, स्पष्ट समूह जो वैध रूप से वातावरणों के बीच भिन्न होता है।
- **Provisioning tool**: परिभाषाएँ पढ़ता है, वर्तमान state पढ़ता है, एक योजना गणना करता है, और इसे प्रदाता के API के ज़रिए लागू करता है।
- **State record**: उपकरण क्या मौजूद मानता है, या तो उपकरण द्वारा अनुरक्षित एक state file या प्रदाता का अपना record, diffs गणना करने के लिए उपयोग।
- **Pipeline**: हर बदलाव पर सत्यापन, tests, और योजनाएँ चलाती है, और स्वीकृत बदलाव लागू करती है।
- **Version control**: हर बदलाव का इतिहास और वह जगह जहाँ समीक्षा होती है।

## संरचना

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

एक engineer एक परिभाषा बदलता है और एक pull request खोलता है। pipeline syntax सत्यापित करती है, संश्लेषित परिभाषाओं के विरुद्ध unit tests चलाती है, और वांछित state की दर्ज और वास्तविक state से तुलना करके एक योजना गणना करती है। समीक्षक कोड और योजना एक साथ पढ़ते हैं, जो मायने रखता है क्योंकि एक-पंक्ति बदलाव एक डेटाबेस बदलने का संकेत दे सकता है। स्वीकृत होने पर, pipeline प्रदाता के API के ज़रिए योजना लागू करती है और state record अद्यतन करती है। नियमित काम के लिए किसी को production पर console write पहुँच की ज़रूरत नहीं।

## उदाहरण

यह उदाहरण AWS Cloud Development Kit (CDK) उपयोग करता है, जो आपको TypeScript में परिभाषाएँ लिखने देता है। वही विचार Terraform, Pulumi, या Bicep पर लागू होते हैं। stack एक order-processing सर्विस परिभाषित करता है: एक table, एक dead-letter queue के साथ एक queue, और एक function, वातावरण अंतर एक typed settings object में पकड़े गए।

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

क्योंकि परिभाषा साधारण कोड है, आप cloud को कुछ भी छूने से पहले इसे unit test कर सकते हैं। ये tests संश्लेषित template जाँचने के लिए CDK assertions library उपयोग करते हैं।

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

pipeline में, `cdk diff` समीक्षा के लिए योजना उत्पन्न करता है और `cdk deploy` इसे लागू करता है। एक दूसरे क्षेत्र में stack खड़ा करना `env` मान में एक-पंक्ति बदलाव बन जाता है, किसी भी दूसरे की तरह समीक्षित।

## कब उपयोग करें

- आप एक cloud या virtualization platform पर चलते हैं जहाँ infrastructure APIs के ज़रिए बनाया जाता है।
- आपको एक से अधिक वातावरण, या एक वातावरण की एक से अधिक प्रति चाहिए, और उन्हें मेल खाना चाहिए।
- auditors, सुरक्षा टीमों, या आपकी अपनी incident समीक्षाओं को infrastructure बदलावों का इतिहास चाहिए।
- आप एक वातावरण, एक खाते, या एक क्षेत्र खोने से पुनर्निर्माण के बजाय फिर से बनाकर उबरना चाहते हैं।
- कई टीमें एक platform साझा करती हैं और बदलावों का अनुरोध करने और करने का एक समीक्षा योग्य तरीक़ा चाहिए।

## कब उपयोग न करें

- एक-बार के प्रयोग के लिए जिसे आप घंटे के भीतर हटा देंगे। click करना तेज़ है, जब तक यह वास्तव में हटाया जाए।
- उन संसाधनों के लिए जिन्हें आपका tooling अच्छी तरह प्रबंधित नहीं कर सकता (कुछ legacy उपकरण, licenses, या hardware), जहाँ एक दस्तावेज़ित [रनबुक](../रनबुक/) एक आधी-काम करती script से अधिक ईमानदार है।
- जब कोई कोड नियमित रूप से नहीं चलाएगा। एक साल पहले अंतिम बार लागू एक परिभाषा एक ऐतिहासिक दस्तावेज़ है, infrastructure as code नहीं।
- platform को समझने के प्रतिस्थापन के रूप में। एक ग़लत समझे network डिज़ाइन को लपेटने वाला कोड ग़लतफ़हमी को ईमानदारी से पुनरुत्पादित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वातावरण निर्माण से पुनरुत्पादनीय और सुसंगत हैं | उपकरण सीखने और मौजूदा संपदा को संहिताबद्ध करने का शुरुआती प्रयास |
| हर बदलाव version control में समीक्षित और दर्ज होता है | state files और भटकाव अपने विफलता तरीक़े जोड़ते हैं |
| recovery का मतलब चरण याद करने के बजाय कोड फिर से चलाना है | एक ख़राब बदलाव अब जल्दी कई वातावरण तोड़ सकता है |
| testing और static analysis ship होने से पहले ग़लतियाँ पकड़ते हैं | योजनाएँ मासूम diffs के पीछे विनाशकारी प्रतिस्थापन छिपा सकती हैं |
| परिभाषाएँ सिस्टम को सटीक रूप से दस्तावेज़ित करती हैं | प्रदाताओं पर अमूर्तताएँ रिसती हैं, और उपकरण upgrades में काम लगता है |

केंद्रीय तनाव एक अकेले बदलाव की गति और सभी बदलावों की सुरक्षा के बीच है। console में एक setting संपादित करने में तीस सेकंड लगते हैं; कोड लिखना, समीक्षा करना, और लागू करना अधिक समय लेता है। लाभ दूसरी, दसवीं, और सौवीं बार से आता है, और उन incidents से जो कभी नहीं होते क्योंकि बदलाव समीक्षित था और वातावरण फिर से बनाया जा सकता था। टीमों को लाभ तभी मिलता है जब वे पूरी तरह प्रतिबद्ध हों: अगर band से बाहर console संपादन सामान्य बने रहें, तो कोड और दुनिया अलग हो जाते हैं, और कोड एक दायित्व बन जाता है क्योंकि लोग इस पर भरोसा करते हैं जबकि यह झूठ बोलता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भटकाव का पता लगाएँ।** एक कार्यक्रम पर एक योजना चलाएँ और alert करें जब यह ख़ाली न हो। एक अप्रत्याशित diff का मतलब है किसी ने कोड के बाहर दुनिया बदली। [GitOps](../gitops/) इसे एक निरंतर सामंजस्य loop के साथ आगे ले जाता है।
- **योजनाएँ सावधानी से पढ़ें।** कुछ गुण बदलाव एक संसाधन के प्रतिस्थापन को मजबूर करते हैं। stateful संसाधनों (डेटाबेस, buckets, DNS zones) के प्रतिस्थापनों को pipeline विफल करने दें जब तक स्पष्ट रूप से अनुमति न हो, आदर्श रूप से [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) के ज़रिए।
- **stacks को छोटा रखें।** परिभाषाओं को जीवनचक्र और स्वामित्व द्वारा बाँटें: networking शायद ही कभी बदलता है, application संसाधन प्रतिदिन बदलते हैं। छोटे stacks छोटा विस्फोट दायरा और तेज़ योजनाएँ देते हैं।
- **state की रक्षा करें।** अगर आपका उपकरण एक state file रखता है, तो इसे locking, encryption, और versioning के साथ दूरस्थ रूप से संग्रहीत करें। इसे कभी repository में commit न करें; इसमें secrets हो सकते हैं।
- **secrets को परिभाषाओं से बाहर रखें।** इसके बजाय एक secret store संदर्भित करें; [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **जहाँ कर सकें declarative चुनें।** क्रम में APIs बुलाने वाली imperative scripts संकीर्ण अर्थ में IaC हैं, लेकिन वे शायद ही कभी “पहले से मौजूद” या “आंशिक रूप से बना” अच्छी तरह संभालती हैं।
- **अपरिवर्तनीयता के साथ जोड़ें।** IaC infrastructure का वर्णन करता है; [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) तय करता है कि इससे बने servers संशोधित होने के बजाय बदले जाते हैं।
- **कई स्तरों पर परखें।** संश्लेषित templates पर unit tests तेज़ हैं। integration tests जो एक अल्पकालिक वातावरण बनाते हैं और smoke tests चलाते हैं धीमे हैं और प्रदाता-विशिष्ट आश्चर्य पकड़ते हैं।

## ज्ञात उपयोग

- हैशीकॉर्प Terraform और इसका open source fork OpenTofu कई प्रदाताओं में एक plan और apply workflow के साथ HCL परिभाषाएँ उपयोग करते हैं।
- एडब्ल्यूएस CloudFormation और AWS CDK AWS संसाधन परिभाषित करते हैं; CDK TypeScript और दूसरी भाषाओं से CloudFormation templates संश्लेषित करता है।
- एज़्योर Resource Manager templates और Bicep Azure के लिए वही करते हैं।
- पुलुमी आपको TypeScript, Python, Go, और .NET भाषाओं में परिभाषाएँ लिखने देता है।
- एन्सिबल, शेफ़, और पपेट जैसे विन्यास प्रबंधन उपकरण servers पर कोड-परिभाषित विन्यास लागू करते हैं, IaC परिवार का पुराना आधा।

## संबंधित पैटर्न

- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): servers को जगह पर बदलने के बजाय प्रतिस्थापित करके IaC पर बनता है।
- [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/): servers को नियमित रूप से फिर से बनाने के लिए IaC उपयोग करता है, साबित करते हुए कि परिभाषाएँ पूर्ण हैं।
- [GitOps](../gitops/): IaC के लिए एक विशिष्ट संचालन मॉडल जहाँ agents निरंतर Git से वांछित state खींचते और सामंजस्य करते हैं।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): स्वचालित नियम जो IaC बदलावों को लागू होने से पहले जाँचते हैं।
- [स्नोफ़्लेक सर्वर](../स्नोफ़्लेक-सर्वर/): वह anti-pattern जिसे रोकने के लिए IaC मौजूद है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): infrastructure बदलावों के लिए delivery तंत्र, जैसे application बदलावों के लिए।
- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): IaC एक stack की एक जैसी प्रतियाँ बनाना व्यावहारिक बनाता है।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): application-पक्ष समकक्ष, वातावरण अंतरों को build से बाहर रखता।

## संदर्भ और आगे पढ़ने के लिए

- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020। मानक पुस्तक-लंबाई विवेचन।
- Martin Fowler, “InfrastructureAsCode”, martinfowler.com, 2016। <https://martinfowler.com/bliki/InfrastructureAsCode.html>
- Martin Fowler, “SnowflakeServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/SnowflakeServer.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। अध्याय 11 infrastructure और वातावरणों के प्रबंधन को शामिल करता है। <https://martinfowler.com/books/continuousDelivery.html>
- Microsoft, “What is infrastructure as code (IaC)?”, Microsoft Learn। <https://learn.microsoft.com/en-us/devops/deliver/what-is-infrastructure-as-code>
- AWS, “What is the AWS CDK?”, AWS Cloud Development Kit Developer Guide। <https://docs.aws.amazon.com/cdk/v2/guide/home.html>
- HashiCorp, Terraform दस्तावेज़ीकरण। <https://developer.hashicorp.com/terraform/docs>
- Gene Kim, Jez Humble, Patrick Debois, John Willis, और Nicole Forsgren, *The DevOps Handbook*, दूसरा संस्करण, IT Revolution, 2021। <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- Wikipedia, “Infrastructure as code”। <https://en.wikipedia.org/wiki/Infrastructure_as_code>
