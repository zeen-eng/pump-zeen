// الصفحات النصية (من نحن، الخصوصية): الشعار وزر اللغة فقط
import { $, $$ } from '../core/dom.js';
import { LOGO } from '../ui/common.js';
import { langButton } from '../i18n/index.js';

$$('[data-logo]').forEach(n => n.innerHTML = LOGO);
$('#langSlot').append(langButton());
