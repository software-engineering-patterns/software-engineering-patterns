---
title: 心理可接受性
slug: 心理可接受性
category: security
kind: pattern
summary: 设计安全机制，使安全的路径就是容易的、自然的路径，并与人们对自己想要保护的东西的既有思考方式相符。
aliases:
  - 可用安全
  - 安全使用的便利性
  - Usable security
  - Ease of safe use
tags:
  - saltzer-schroeder
  - usability
  - human-factors
  - ux
related:
  - 默认安全
  - 故障安全默认
  - 多因素认证
  - 单点登录
  - 机制经济性
  - 最小权限原则
  - 权限分离
---
# 心理可接受性

## 概要

心理可接受性是说，一个保护机制只有在人们正确地、例行地、无需英雄般的努力就能使用它时才会起作用。设计界面，使安全的选择就是容易的选择，用人们已经在使用的思考方式来表达控制，并且只在风险证明其合理的地方付出摩擦。一个被用户绕过的机制根本不提供任何保护，无论它在纸面上看起来多么强大。

## 别名

可用安全（usable security）、安全使用的便利性（ease of safe use）。从这条原则发展出来的研究领域被称为[可用安全](https://en.wikipedia.org/wiki/Usable_security)。

## 意图

让保护机制适合使用它的人，使正确的使用成为阻力最小的路径，而由困惑或疲劳造成的错误变得罕见。

## 问题

Saltzer 和 Schroeder 在 1975 年提出了这条原则：“至关重要的是，人机界面要被设计得易于使用，使用户例行地、自动地正确应用保护机制。”他们还补充了常常被遗忘的第二点：“在用户对其保护目标的心理图景与他必须使用的机制相符的程度上，错误将会被减到最少。”

考虑一家公司内部维基中的一个文档共享功能。工程师们直接暴露了真实的访问控制模型：一个带有一个主体字段以及 `read`、`write`、`comment`、`share` 和 `inherit` 复选框的对话框，另一个标签页上还有一个单独的“公开链接”开关。一位产品经理想要让三位同事对一份季度预测发表评论。这位产品经理不确定 `comment` 是否意味着 `read`，所以勾选了所有选项。为了避免在星期五晚上收到一封“打不开”的邮件，这位产品经理还打开了公开链接。现在，任何看到这个链接的人都可以编辑并再次共享这份预测，而这个链接最终被粘贴进了一个供应商的支持工单之中。

这个故事中没有人是通常意义上的粗心。这个机制要求人们把“让这三个人发表评论”翻译为一种与他们的目标不相符的规格说明语言，而在限制性方向上稍微弄错的代价（一位恼火的同事）感觉上比在宽松方向上弄错的代价（一次看不见的暴露）更大。Saltzer 和 Schroeder 恰恰预言了这一点：“如果他必须把自己对保护需求的图景翻译为一种截然不同的规格说明语言，他就会犯错。”

## 背景与制约因素

- **人们有安全之外的目标。** 他们想要完成自己的工作。阻碍工作的安全会被绕过：贴在便利贴上的密码、共享的账户、被禁用的警告。
- **用户依据心智模型而不是机制行事。** 人们用“我的团队”、“这份文档”和“一周之内”来思考，而不是用主体、权限位和继承来思考。
- **摩擦是一种预算。** 每一个提示、警告和确认都会花费注意力。在所有地方都花费它，它就会用完，这就是应用于软件的[警报疲劳](https://en.wikipedia.org/wiki/Alarm_fatigue)。
- **在感知上，错误是不对称的。** 一个过于严格的设置会在今天引起一次可见的投诉；一个过于宽松的设置会造成一个可能永远不会浮现的、看不见的风险。
- **专家控制仍然很重要。** 管理员需要精确的、可审计的设置。把它们完全隐藏起来，会让系统对运维它的人来说变得更不安全。
- **强度和可用性可以一致。** 通行密钥（passkey）比密码更强也更容易使用；权衡并不总是一种取舍。

## 解决方案

把人视为保护系统的一部分，并为他们进行设计。四个举措完成了大部分工作。

1. **为意图建模，而不是为机制建模。** 用用户的词汇提供选择（“Acme 中的人可以查看”），并在你可以审查和测试的代码中把它们翻译为底层的访问控制条目。
2. **让安全的路径成为默认的、最短的路径。** 最少的点击应当带来一个安全的结果。风险更高的选项存在，但它们需要有意的操作。这与[默认安全](../默认安全/)有所重叠，后者关注的是发布时的配置；心理可接受性关注的是之后的每一次交互。
3. **在后果发生之前用平实的语言展示它们。** 一句话的预览（“任何拥有链接的人都可以编辑此文档，直到你将其关闭”）比任何数量的复选框都能拦住更多的错误。
4. **按照风险调整摩擦。** 对低风险的操作不提示，对中等风险的操作要求确认，而对危险且难以撤销的操作要求一个有意的步骤（重新输入一个名称、一次新的第二因素验证）。

参与者有：

- **用户**：一个有着一个目标、并对自己想要保护的东西有一个心智模型的人。
- **意图模型**：界面所提供的词汇，被选择为与用户的心智模型相符。
- **翻译器**：把一个意图映射到精确机制（访问控制条目、令牌范围、防火墙规则）的代码。
- **后果预览**：根据同一个意图生成的平实语言描述，使用户读到的就是系统所做的。
- **摩擦策略**：根据一个操作的风险决定它需要多少确认。

## 结构

```mermaid
flowchart LR
    U[User goal] --> I[Intent model]
    I --> P[Consequence preview]
    I --> F[Friction policy]
    F -->|none, confirm, or retype| C[Commit]
    P --> U
    C --> T[Translator]
    T --> A[(Access-control entries)]
```

用户通过意图模型表达一个目标。系统展示一个从那个意图推导出来的预览，并要求与风险成比例的确认。只有到那时，翻译器才会产出低层的访问控制条目。因为预览和翻译来自同一个意图对象，用户读到的句子不可能偏离系统所强制执行的东西。

## 示例

这个共享服务用意图取代了权限位对话框。预览句子、摩擦级别和访问控制列表都是从一个值推导出来的。

```typescript
type Audience =
  | { kind: "people"; emails: readonly string[] }
  | { kind: "organization"; domain: string }
  | { kind: "anyone-with-link" };

type Access = "view" | "comment" | "edit";
type Sensitivity = "public" | "internal" | "confidential";

export interface ShareIntent {
  documentId: string;
  documentTitle: string;
  audience: Audience;
  access: Access;
  expiresInDays: number | null;
}

type Permission = "read" | "comment" | "write";

interface AclEntry {
  principal: string;
  permissions: readonly Permission[];
  expiresAt: Date | null;
}

const PERMISSIONS: Record<Access, readonly Permission[]> = {
  view: ["read"],
  comment: ["read", "comment"],
  edit: ["read", "comment", "write"],
};

const ACCESS_VERB: Record<Access, string> = { view: "view", comment: "view and comment on", edit: "edit" };

export function toAcl(intent: ShareIntent, now: Date): AclEntry[] {
  const expiresAt = intent.expiresInDays === null ? null : new Date(now.getTime() + intent.expiresInDays * 86_400_000);
  const permissions = PERMISSIONS[intent.access]; // never grants "share": re-sharing is an owner decision
  switch (intent.audience.kind) {
    case "people":
      return intent.audience.emails.map((email) => ({ principal: `user:${email.toLowerCase()}`, permissions, expiresAt }));
    case "organization":
      return [{ principal: `domain:${intent.audience.domain}`, permissions, expiresAt }];
    case "anyone-with-link":
      return [{ principal: "link:bearer", permissions, expiresAt }];
  }
}

export function describe(intent: ShareIntent, now: Date): string {
  const who =
    intent.audience.kind === "people"
      ? intent.audience.emails.length === 1
        ? intent.audience.emails[0]
        : `${intent.audience.emails.length} people you named`
      : intent.audience.kind === "organization"
        ? `Anyone signed in with an @${intent.audience.domain} account`
        : "Anyone who has the link, including people outside your company,";
  const until =
    intent.expiresInDays === null
      ? "until you turn it off"
      : `until ${new Date(now.getTime() + intent.expiresInDays * 86_400_000).toDateString()}`;
  return `${who} can ${ACCESS_VERB[intent.access]} "${intent.documentTitle}" ${until}.`;
}

export type Friction =
  | { kind: "none" }
  | { kind: "confirm"; message: string }
  | { kind: "retype-title"; message: string };

export function frictionFor(intent: ShareIntent, sensitivity: Sensitivity): Friction {
  const external = intent.audience.kind === "anyone-with-link";
  if (sensitivity === "confidential" && external) {
    return { kind: "retype-title", message: "This document is confidential. Type its title to share it outside the company." };
  }
  if (external && (intent.access === "edit" || intent.expiresInDays === null)) {
    return { kind: "confirm", message: "Anyone with this link will have access. Share anyway?" };
  }
  return { kind: "none" }; // sharing with named colleagues needs no ceremony
}
```

服务使用这些辅助函数，先预览，后提交。确认检查在服务器上运行，所以一个客户端无法跳过它。

```typescript
interface DocumentStore {
  sensitivityOf(documentId: string): Promise<Sensitivity>;
  replaceAcl(documentId: string, entries: AclEntry[]): Promise<void>;
}

declare const documents: DocumentStore;

export async function previewShare(intent: ShareIntent) {
  const now = new Date();
  const sensitivity = await documents.sensitivityOf(intent.documentId);
  return { sentence: describe(intent, now), friction: frictionFor(intent, sensitivity) };
}

export async function commitShare(intent: ShareIntent, confirmation: { confirmed: boolean; typedTitle?: string }): Promise<void> {
  const friction = frictionFor(intent, await documents.sensitivityOf(intent.documentId));
  if (friction.kind === "confirm" && !confirmation.confirmed) throw new Error("Confirmation required.");
  if (friction.kind === "retype-title" && confirmation.typedTitle?.trim() !== intent.documentTitle) {
    throw new Error("The title you typed does not match.");
  }
  await documents.replaceAcl(intent.documentId, toAcl(intent, new Date()));
}

// The dialog opens with the safe, common choice already selected.
export function defaultIntent(documentId: string, documentTitle: string, colleagues: string[]): ShareIntent {
  return { documentId, documentTitle, audience: { kind: "people", emails: colleagues }, access: "comment", expiresInDays: null };
}
```

有了这个设计，产品经理挑选三个名字和“可以评论”，看到 “3 people you named can view and comment on "Q3 forecast" until you turn it off.”（你指定的 3 个人可以查看并评论“Q3 forecast”，直到你将其关闭），然后点击共享，完全没有任何提示。只有罕见的、有风险的组合（一份向任何拥有链接的人开放的机密文档）才需要付出真正的努力，而那种努力正是会让人们停下来阅读的那一种。

## 何时使用

- 任何由普通用户配置或与之交互的安全控制：共享、权限、身份验证、隐私设置、警告。
- 运维人员在时间压力下设置策略的管理控制台。
- 面向开发者的安全 API，在那里“用户”是一位在一个安全的函数与一个不安全的函数之间做选择的程序员。
- 你看到变通办法的地方：共享的密码、被禁用的检查、全面的“允许全部”规则。它们是机制不被其用户接受的证据。

## 何时不使用

- 作为移除保护第三方的控制的理由。让一个危险的操作对一个用户来说很方便，对其他所有人来说可能是无法接受的。
- 在法规或安全要求一个特定的、有意的程序的地方，例如一份签署的变更请求。让这个程序清晰明了，但不要隐藏它。
- 作为把专家管理员所需要的精确性简化掉的理由。改为为他们提供一个高级视图。
- 当“可用性”是完全跳过一项控制的幌子时。这条原则要求的是可用的保护，而不是更少的保护。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 人们正确地使用机制，而不是绕过它 | 意图模型隐藏了一些用户想要的细节 |
| 更少的配置错误和过于宽泛的授权 | 把意图翻译为机制意味着有更多的代码需要测试 |
| 警告保持有意义，因为它们很罕见 | 需要用户研究，而不仅仅是工程 |
| 平实语言的预览能在错误上线之前拦住它们 | 如果翻译是错误的，简化的词汇可能会造成误导 |
| 常常能同时提升安全性和生产力 | 成比例的摩擦需要一个可靠的风险概念 |

核心矛盾在于控制与理解之间。一个暴露了每一个旋钮的机制精确而富有表现力，而用户会错误地配置它。一个只提供少数几个意图层面选择的机制易于被正确地使用，却无法表达每一种策略。解决办法是让常见的、安全的意图毫不费力，为罕见的情况保留一条专家路径，并从同一个来源生成用户的预览和被强制执行的策略，使它们不可能不一致。

## 实现要点

- **与真实的用户一起测试。** Whitten 和 Tygar 对 PGP 5.0 的研究发现，大多数参与者无法在 90 分钟之内正确地对一条消息进行签名和加密，即使按照通常的标准来看这个界面看起来很好。通过阅读你自己的代码，你不会发现这些失败。
- **优先选择消除决策的机制。** 通行密钥、[单点登录](../单点登录/)和自动证书续期消除了整类的用户错误，而不是要求用户去避免它们。
- **淘汰培养坏习惯的策略。** 强制定期更改密码和复杂的组成规则会把人们推向可预测的模式；NIST SP 800-63B 建议不要使用这两者。
- **让警告具体且可操作。** “这个链接给予 Acme 之外的任何人编辑权限”比“你确定吗？”效果更好。
- **计算提示的次数。** 跟踪每一个确认出现的频率以及用户接受它的频率。一个 99.9% 的时间都被接受的提示很可能只是噪音。
- **也把它应用于开发者。** 为不安全的 API 命名，使它们看起来就不安全，并让安全的 API 成为更短的那一个，就像在[故障安全默认](../故障安全默认/)和[默认安全](../默认安全/)中那样。

## 已知应用

- 通行密钥建立在 FIDO2 和 WebAuthn 标准之上，并得到了主要操作系统供应商的支持，它用一个设备解锁手势取代了密码，同时还能抵御钓鱼攻击。
- Let's Encrypt 和 ACME 协议让获取和续期 TLS 证书变成了自动的，这消除了一项手动的、容易出错的杂务，并帮助 HTTPS 成为常态。
- Google Chrome 团队在衡量了用户的反应之后重新设计了它的证书警告，并报告用户听从警告的频率有了显著提高（Felt 等，CHI 2015）。
- 许多代码托管平台要求你在删除一个仓库之前输入它的名称，这是针对一个不可逆操作的成比例的摩擦。
- NIST SP 800-63B 援引可用性研究，让密码指南不再强调组成规则和定期更改。

## 相关模式

- [默认安全](../默认安全/)：让初始配置是安全的；心理可接受性让之后的每一次交互都安全而容易。
- [故障安全默认](../故障安全默认/)：除非被授予，否则拒绝访问，所以一位困惑的用户的遗漏是安全的。
- [多因素认证](../多因素认证/)：更强的身份验证，它的采用在很大程度上取决于它用起来有多舒适。
- [单点登录](../单点登录/)：减少了密码疲劳，这是一种经典的心理可接受性失败。
- [机制经济性](../机制经济性/)：一个更简单的机制对用户来说更容易理解，对审查者来说也更容易检查。
- [最小权限原则](../最小权限原则/)：基于意图的共享让窄授权和宽授权一样容易。
- [权限分离](../权限分离/)：审批流程必须易于被认真地使用，否则它们会退化为走过场。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。<https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Alma Whitten 和 J. D. Tygar，“Why Johnny Can't Encrypt: A Usability Evaluation of PGP 5.0”，第 8 届 USENIX Security Symposium，1999 年。<https://www.usenix.org/conference/8th-usenix-security-symposium/why-johnny-cant-encrypt-usability-evaluation-pgp-50>
- Anne Adams 和 Martina Angela Sasse，“Users Are Not the Enemy”，*Communications of the ACM*，第 42 卷，第 12 期，1999 年。
- Cormac Herley，“So Long, and No Thanks for the Externalities: The Rational Rejection of Security Advice by Users”，New Security Paradigms Workshop，2009 年。
- Lorrie Faith Cranor 和 Simson Garfinkel（编），*Security and Usability: Designing Secure Systems That People Can Use*，O'Reilly，2005 年。
- Adrienne Porter Felt 等，“Improving SSL Warnings: Comprehension and Adherence”，ACM CHI Conference on Human Factors in Computing Systems，2015 年。
- NIST，*Digital Identity Guidelines: Authentication and Authenticator Management*，Special Publication 800-63B。<https://pages.nist.gov/800-63-4/sp800-63b.html>
- Wikipedia，“Usable security”。<https://en.wikipedia.org/wiki/Usable_security>
- Wikipedia，“Saltzer and Schroeder's design principles”。<https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
