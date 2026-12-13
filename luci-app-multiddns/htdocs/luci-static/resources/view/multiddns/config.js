'use strict';
'require view';
'require form';
'require fs';
'require poll';
'require ui';
'require dom';

var BIN = '/usr/bin/multiddns';

var PROVIDERS = {
	dynv6: 'dynv6',
	duckdns: 'DuckDNS',
	cloudflare: 'Cloudflare',
	dyndns2: 'DynDNS2 (No-IP, DynDNS)',
	custom: _('Custom URL')
};

function fmtTime(ts) {
	return (ts > 0) ? new Date(ts * 1000).toLocaleString() : '-';
}

function resultText(j) {
	if (!j.enabled)
		return _('Disabled');

	switch (j.result) {
	case 'ok':
		return _('Updated');
	case 'unchanged':
		return _('Unchanged');
	case 'error':
		return _('Error');
	default:
		return _('Not run yet');
	}
}

function renderStatus(st) {
	var jobs = (st && st.jobs) || [];
	var table = E('table', { 'class': 'table' }, [
		E('tr', { 'class': 'tr table-titles' }, [
			E('th', { 'class': 'th' }, _('Job')),
			E('th', { 'class': 'th' }, _('Provider')),
			E('th', { 'class': 'th' }, _('Family')),
			E('th', { 'class': 'th' }, _('Domain')),
			E('th', { 'class': 'th' }, _('Result')),
			E('th', { 'class': 'th' }, _('IP address')),
			E('th', { 'class': 'th' }, _('Last check')),
			E('th', { 'class': 'th' }, _('Next check')),
			E('th', { 'class': 'th' }, _('Message'))
		])
	]);

	if (!jobs.length) {
		table.appendChild(E('tr', { 'class': 'tr placeholder' },
			E('td', { 'class': 'td', 'colspan': 9 }, E('em', _('No jobs configured')))));
	}

	jobs.forEach(function(j) {
		table.appendChild(E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td', 'data-title': _('Job') }, j.section),
			E('td', { 'class': 'td', 'data-title': _('Provider') }, PROVIDERS[j.provider] || j.provider),
			E('td', { 'class': 'td', 'data-title': _('Family') }, (j.family == 'ipv4') ? 'IPv4' : 'IPv6'),
			E('td', { 'class': 'td', 'data-title': _('Domain') }, j.domain || '-'),
			E('td', { 'class': 'td', 'data-title': _('Result') }, resultText(j)),
			E('td', { 'class': 'td', 'data-title': _('IP address') }, j.ip || '-'),
			E('td', { 'class': 'td', 'data-title': _('Last check') }, fmtTime(j.time)),
			E('td', { 'class': 'td', 'data-title': _('Next check') }, (st.running && j.enabled) ? fmtTime(j.next) : '-'),
			E('td', { 'class': 'td', 'data-title': _('Message') }, j.message || '-')
		]));
	});

	return E('div', {}, [
		E('p', {}, [
			E('strong', _('Service status') + ': '),
			(st && st.running) ? _('Running') : _('Stopped')
		]),
		table
	]);
}

return view.extend({
	render: function() {
		var m, s, o, p;
		var statusBox = E('div', {}, E('em', _('Collecting data...')));
		var logBox = E('textarea', {
			'class': 'cbi-input-textarea',
			'readonly': 'readonly',
			'wrap': 'off',
			'rows': 12,
			'style': 'width:100%; font-family:monospace'
		});

		function refresh() {
			return Promise.all([
				L.resolveDefault(fs.exec_direct(BIN, [ 'status' ], 'json'), null),
				L.resolveDefault(fs.exec('/sbin/logread', [ '-e', 'multiddns' ]), null)
			]).then(function(res) {
				dom.content(statusBox, renderStatus(res[0] || {}));

				var lines = ((res[1] && res[1].stdout) || '').trim().split('\n').slice(-60);
				logBox.value = lines.join('\n');
				logBox.scrollTop = logBox.scrollHeight;
			});
		}

		var updateBtn = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'click': ui.createHandlerFn(this, function() {
				return fs.exec(BIN, [ 'run', '--force' ]).then(function(r) {
					var out = ((r.stdout || '') + (r.stderr || '')).trim() || '-';
					ui.addNotification(null, E('pre', {}, out), (r.code === 0) ? 'info' : 'warning');
					return refresh();
				});
			})
		}, _('Update now'));

		m = new form.Map('multiddns', _('Multi DDNS'),
			_('Update dynamic DNS records for several providers. Each job has its own provider, address family, IP source and update interval.'));

		s = m.section(form.NamedSection, 'global', 'global', _('Global Settings'));
		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;

		s = m.section(form.GridSection, 'job', _('Update Jobs'),
			_('Add one job per hostname and address family. Save and apply after changes.'));
		s.addremove = true;
		s.anonymous = false;
		s.nodescriptions = true;

		o = s.option(form.Flag, 'enabled', _('Enabled'));
		o.editable = true;
		o.default = '1';
		o.rmempty = false;

		o = s.option(form.ListValue, 'provider', _('Provider'));
		o.value('dynv6', PROVIDERS.dynv6);
		o.value('duckdns', PROVIDERS.duckdns);
		o.value('cloudflare', PROVIDERS.cloudflare);
		o.value('dyndns2', PROVIDERS.dyndns2);
		o.value('custom', PROVIDERS.custom);
		o.default = 'dynv6';

		o = s.option(form.ListValue, 'family', _('Family'),
			_('Which record to update: A (IPv4) or AAAA (IPv6).'));
		o.value('ipv4', 'IPv4');
		o.value('ipv6', 'IPv6');
		o.default = 'ipv6';

		o = s.option(form.Value, 'domain', _('Domain'),
			_('Full hostname to update, for example myhost.dynv6.net, myhost.duckdns.org or home.example.com.'));
		o.rmempty = false;
		o.datatype = 'hostname';

		o = s.option(form.ListValue, 'source', _('IP source'),
			_('WAN interface: read the address from a router interface. External service: ask a public "what is my IP" service. Automatic: WAN interface first, external service as fallback.'));
		o.value('auto', _('Automatic'));
		o.value('interface', _('WAN interface'));
		o.value('device', _('Network device'));
		o.value('url', _('External service'));
		o.default = 'auto';

		o = s.option(form.Value, 'interval', _('Update interval (minutes)'),
			_('How often the address is checked. The DNS provider is only contacted when the address changed.'));
		o.datatype = 'range(1,1440)';
		o.default = '5';
		o.placeholder = '5';
		o.rmempty = false;

		/* credentials */
		o = s.option(form.Value, 'token', _('Token'),
			_('API token of the provider. For Cloudflare use an API token with Zone:DNS:Edit permission.'));
		o.password = true;
		o.modalonly = true;
		o.depends('provider', 'dynv6');
		o.depends('provider', 'duckdns');
		o.depends('provider', 'cloudflare');
		o.depends('provider', 'custom');

		o = s.option(form.Value, 'cf_zone', _('Cloudflare zone'),
			_('Zone (root domain) of the record, for example example.com. Leave empty to use the last two labels of the domain.'));
		o.modalonly = true;
		o.depends('provider', 'cloudflare');

		o = s.option(form.Value, 'username', _('Username'));
		o.modalonly = true;
		o.depends('provider', 'dyndns2');
		o.depends('provider', 'custom');

		o = s.option(form.Value, 'password', _('Password'));
		o.password = true;
		o.modalonly = true;
		o.depends('provider', 'dyndns2');
		o.depends('provider', 'custom');

		o = s.option(form.Value, 'server', _('Server'),
			_('DynDNS2 server. No-IP: dynupdate.no-ip.com, DynDNS: members.dyndns.org (default).'));
		o.modalonly = true;
		o.placeholder = 'members.dyndns.org';
		o.depends('provider', 'dyndns2');

		o = s.option(form.Value, 'custom_url', _('Update URL'),
			_('Placeholders: [IP] [DOMAIN] [USERNAME] [PASSWORD] [TOKEN]. Values are inserted as is, so URL-encode special characters yourself.'));
		o.modalonly = true;
		o.placeholder = 'https://example.org/update?host=[DOMAIN]&ip=[IP]&key=[TOKEN]';
		o.depends('provider', 'custom');

		o = s.option(form.Value, 'success_regex', _('Success pattern'),
			_('Optional regular expression the response must match. Without it any HTTP 2xx answer counts as success.'));
		o.modalonly = true;
		o.placeholder = '^(good|ok)';
		o.depends('provider', 'custom');

		/* IP sources */
		o = s.option(form.Value, 'interface', _('Interface'),
			_('Logical interface name, for example wan6 or wan. Defaults to wan6 (IPv6) or wan (IPv4).'));
		o.modalonly = true;
		o.placeholder = 'wan6';
		o.depends('source', 'interface');

		o = s.option(form.Value, 'device', _('Device'),
			_('Physical device name, for example eth1 or pppoe-wan. Leave empty for any device.'));
		o.modalonly = true;
		o.placeholder = 'eth1';
		o.depends('source', 'device');

		o = s.option(form.Value, 'ip_url', _('Service URL'),
			_('Service that returns the public address as plain text. Leave empty to use the built-in list.'));
		o.modalonly = true;
		o.placeholder = 'https://ip.3322.net';
		o.depends('source', 'url');
		o.depends('source', 'auto');

		o = s.option(form.Value, 'force_hours', _('Forced refresh (hours)'),
			_('Contact the provider even if the address did not change after this many hours. 0 disables it.'));
		o.modalonly = true;
		o.datatype = 'uinteger';
		o.default = '24';
		o.placeholder = '24';

		o = s.option(form.Flag, 'insecure', _('Skip certificate check'),
			_('Do not verify HTTPS certificates. Not recommended.'));
		o.modalonly = true;
		o.default = '0';

		return m.render().then(L.bind(function(mapEl) {
			poll.add(refresh, 5);
			refresh();

			return E('div', {}, [
				E('div', { 'class': 'cbi-section' }, [
					E('h3', _('Status')),
					statusBox,
					E('div', { 'class': 'cbi-page-actions' }, updateBtn)
				]),
				mapEl,
				E('div', { 'class': 'cbi-section' }, [
					E('h3', _('Log')),
					logBox
				])
			]);
		}, this));
	}
});
