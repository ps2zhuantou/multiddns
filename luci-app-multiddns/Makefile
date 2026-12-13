#
# Licensed under the MIT License.
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=LuCI support for Multi-provider Dynamic DNS (dynv6, DuckDNS, Cloudflare, DynDNS2, custom)
LUCI_DESCRIPTION:=Lightweight DDNS client with per-job provider, IPv4/IPv6, WAN/device/external IP source and update interval
LUCI_DEPENDS:=+luci-base +curl +ca-bundle +jshn +jsonfilter +ubus
LUCI_PKGARCH:=all

PKG_VERSION:=2.0.0
PKG_RELEASE:=1
PKG_LICENSE:=MIT
PKG_MAINTAINER:=Your Name <you@example.com>

define Package/luci-app-multiddns/conffiles
/etc/config/multiddns
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
