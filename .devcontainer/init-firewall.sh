#!/bin/bash
set -euo pipefail
IFS=$'\n\t'

iptables -P INPUT ACCEPT
iptables -P FORWARD ACCEPT
iptables -P OUTPUT ACCEPT
iptables -F
iptables -X
ipset destroy allowed 2>/dev/null || true

HOST_IP=$(getent ahostsv4 host.docker.internal | awk '{print $1; exit}' || true)
if [ -z "$HOST_IP" ]; then echo "ERROR: cannot find host.docker.internal"; exit 1; fi

DNS_SERVERS=$(awk '/^nameserver/ && $2 ~ /^[0-9.]+$/ {print $2}' /etc/resolv.conf)
if [ -z "$DNS_SERVERS" ]; then echo "ERROR: no IPv4 DNS server found"; exit 1; fi

ipset create allowed hash:ip
for d in api.anthropic.com claude.ai platform.claude.com; do
  ips=$(dig +short A "$d" | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' || true)
  if [ -z "$ips" ]; then echo "ERROR: cannot resolve $d"; exit 1; fi
  for ip in $ips; do ipset add allowed "$ip" -exist; done
done

iptables -A INPUT -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

for s in $DNS_SERVERS; do
  iptables -A OUTPUT -p udp -d "$s" --dport 53 -j ACCEPT
  iptables -A OUTPUT -p tcp -d "$s" --dport 53 -j ACCEPT
done

for p in 3000 3001; do
  iptables -A OUTPUT -p tcp -d "$HOST_IP" --dport "$p" -j ACCEPT
done

iptables -A OUTPUT -p tcp --dport 443 -m set --match-set allowed dst -j ACCEPT
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT DROP
iptables -A OUTPUT -j REJECT --reject-with icmp-admin-prohibited

ip6tables -A INPUT -i lo -j ACCEPT 2>/dev/null || true
ip6tables -A OUTPUT -o lo -j ACCEPT 2>/dev/null || true
ip6tables -P INPUT DROP 2>/dev/null || true
ip6tables -P FORWARD DROP 2>/dev/null || true
ip6tables -P OUTPUT DROP 2>/dev/null || true

echo "Checking the firewall..."
if curl --connect-timeout 5 -s -o /dev/null https://example.com; then echo "ERROR: example.com is reachable"; exit 1; fi
if curl --connect-timeout 5 -s -o /dev/null https://github.com; then echo "ERROR: github.com is reachable"; exit 1; fi
if ! curl --connect-timeout 5 -s -o /dev/null https://api.anthropic.com; then echo "ERROR: api.anthropic.com is not reachable"; exit 1; fi
echo "Firewall OK"
