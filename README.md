# luci-app-multiddns

OpenWrt 多服务商动态域名（DDNS）客户端，带 LuCI 配置界面。
适用于 **OpenWrt 24.10（opkg / .ipk）** 与 **OpenWrt 25.12（apk / .apk）**。

## 支持的服务商

| 服务商 | 说明 |
|---|---|
| dynv6 | Zone + Token |
| DuckDNS | 域名 + Token |
| Cloudflare | API Token（Zone:DNS:Edit），记录不存在会自动创建 |
| DynDNS2 | No-IP、DynDNS 等，填服务器 + 用户名/密码 |
| 自定义 URL | 占位符 `[IP] [DOMAIN] [USERNAME] [PASSWORD] [TOKEN]`，可选成功匹配正则 |

## 每个任务可选

1. **地址类型**：IPv4（A 记录）或 IPv6（AAAA 记录）
2. **IP 来源**：WAN 接口 / 网络设备 / 外部服务 / 自动（先 WAN，失败回退外部服务）
3. **更新频率**：1–1440 分钟，每个任务独立（默认 5 分钟）

其他：地址不变不请求服务商（可设每 N 小时强制刷新）；接口 up / 地址变化立即触发检测；
失败后 1 分钟重试；Token/密码通过 stdin 交给 curl，不出现在 `ps`；日志可在页面和 `logread -e multiddns` 查看。

## 安装

```sh
# 24.10
opkg install luci-app-multiddns_*_openwrt-24.10.ipk luci-i18n-multiddns-zh-cn_*_openwrt-24.10.ipk
# 25.12（CI 产物使用临时密钥签名）
apk add --allow-untrusted luci-app-multiddns-*_openwrt-25.12.apk luci-i18n-multiddns-zh-cn-*_openwrt-25.12.apk
```

进入 **服务 → Multi DDNS**：勾选全局“启用”→ 编辑任务 → 保存并应用。

```sh
multiddns run --force     # 立即强制更新所有任务（忽略频率）
multiddns run <任务名>     # 只运行某个任务
multiddns status          # JSON 状态
```

## GitHub Actions 编译

把本目录全部内容推到仓库（保持 `.github/workflows/build.yml`），在 Actions 页面手动运行（Run workflow）即可，
产物在 Artifacts；运行时填写 release_tag（如 v2.0.0）会同时发布 Release。软件包与架构无关，每个版本编一次即可。
若 SDK 标签 `x86_64-openwrt-24.10` / `x86_64-openwrt-25.12` 不可用，改为 `x86_64-24.10.0` / `x86_64-25.12.0` 之类。

## 注意

- DuckDNS：仅更新 IPv6 时，DuckDNS 可能同时按请求来源刷新 A 记录，这是其接口行为。
- Cloudflare：Zone 留空时取域名最后两段；`.co.uk` 之类多级后缀请手动填写 Zone。
- 开启 `proxied`（橙云）的现有记录只更新 IP，不改变代理状态；新建记录默认不代理。
