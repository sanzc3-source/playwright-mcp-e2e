FROM mcr.microsoft.com/playwright:v1.63.0-noble

USER root

RUN apt-get update \
 && apt-get install -y --no-install-recommends iptables ipset dnsutils jq sudo curl \
 && rm -rf /var/lib/apt/lists/*

RUN npm install -g @anthropic-ai/claude-code@2.1.353

COPY init-firewall.sh /usr/local/bin/init-firewall.sh
RUN chmod 755 /usr/local/bin/init-firewall.sh \
 && echo "pwuser ALL=(root) NOPASSWD: /usr/local/bin/init-firewall.sh" > /etc/sudoers.d/firewall \
 && chmod 0440 /etc/sudoers.d/firewall

RUN mkdir -p /workspaces/playwright-mcp-e2e/node_modules /workspaces/playwright-mcp-e2e/playwright/.auth /home/pwuser/.claude \
 && chown -R pwuser:pwuser /workspaces /home/pwuser/.claude

USER pwuser
WORKDIR /workspaces/playwright-mcp-e2e
