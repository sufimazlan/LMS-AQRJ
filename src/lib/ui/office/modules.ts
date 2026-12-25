import { resolve } from '$app/paths';
import Activity from '@lucide/svelte/icons/activity';
import BookOpen from '@lucide/svelte/icons/book-open';
import BookText from '@lucide/svelte/icons/book-text';
import CalendarHeart from '@lucide/svelte/icons/calendar-heart';
import Clapperboard from '@lucide/svelte/icons/clapperboard';
import ChartNoAxesColumnIncreasing from '@lucide/svelte/icons/chart-no-axes-column-increasing';
import FileText from '@lucide/svelte/icons/file-text';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import HandCoins from '@lucide/svelte/icons/hand-coins';
import Megaphone from '@lucide/svelte/icons/megaphone';
import MessageCircleQuestion from '@lucide/svelte/icons/message-circle-question-mark';
import Mic from '@lucide/svelte/icons/mic';
import QrCode from '@lucide/svelte/icons/qr-code';
import ScanLine from '@lucide/svelte/icons/scan-line';
import Users from '@lucide/svelte/icons/users';
import Wallet from '@lucide/svelte/icons/wallet';
import { m } from '#lib/paraglide/messages.js';

/** Every part of the office, in the order of the menu. The computer's side bar uses it too. */
export const GROUPS = [
	{
		title: m.menu_students,
		items: [
			{
				href: resolve('/(app)/(dilindungi)/urus/daftar-masuk'),
				label: m.menu_checkin,
				icon: QrCode
			},
			{
				href: resolve('/(app)/(dilindungi)/urus/kemajuan'),
				label: m.menu_progress,
				icon: ChartNoAxesColumnIncreasing
			},
			{
				href: resolve('/(app)/(dilindungi)/urus/kelas'),
				label: m.menu_classes,
				icon: GraduationCap
			},
			{ href: resolve('/(app)/(dilindungi)/urus/pelajar'), label: m.menu_people, icon: Users },
			{ href: resolve('/(app)/(dilindungi)/urus/yuran'), label: m.menu_fees, icon: HandCoins },
			{ href: resolve('/(app)/(dilindungi)/urus/tasmik'), label: m.menu_tasmik, icon: Mic },
			{ href: resolve('/(app)/(dilindungi)/urus/kandungan'), label: m.menu_lessons, icon: BookOpen }
		]
	},
	{
		title: m.menu_grow,
		items: [
			{
				href: resolve('/(app)/(dilindungi)/urus/pertanyaan'),
				label: m.menu_enquiries,
				icon: MessageCircleQuestion
			},
			{
				href: resolve('/(app)/(dilindungi)/urus/program'),
				label: m.menu_programs,
				icon: CalendarHeart
			},
			{ href: resolve('/(app)/(dilindungi)/urus/media'), label: m.menu_social, icon: Clapperboard },
			{ href: resolve('/(app)/(dilindungi)/urus/ebook'), label: m.menu_ebooks, icon: BookText },
			{
				href: resolve('/(app)/(dilindungi)/urus/pengumuman'),
				label: m.urus_announce,
				icon: Megaphone
			}
		]
	},
	{
		title: m.menu_money,
		items: [
			{
				href: resolve('/(app)/(dilindungi)/urus/transaksi'),
				label: m.menu_transactions,
				icon: Wallet
			},
			{ href: resolve('/(app)/(dilindungi)/urus/imbas'), label: m.urus_scan_title, icon: ScanLine },
			{ href: resolve('/(app)/(dilindungi)/urus/dokumen'), label: m.menu_invoices, icon: FileText },
			{ href: resolve('/(app)/(dilindungi)/urus/kewangan'), label: m.menu_health, icon: Activity }
		]
	}
];
