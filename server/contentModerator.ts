export interface AdModerationPayload {
  title: string;
  description: string;
  targetUrl: string;
  format: string;
}

export interface AdModerationVerdict {
  aman: boolean;
  alasan: string;
}

interface RuleCategory {
  label: string;
  patterns: RegExp[];
}

const BLOCKED_CATEGORIES: RuleCategory[] = [
  {
    label: 'terindikasi mempromosikan perjudian online, slot, atau taruhan',
    patterns: [
      /\b(judi|judol|slot|gacor|maxwin|scatter|togel|toto|casino|kasino|roulette|poker|sbobet|taruhan|betting|jackpot|rtp\s*live|deposit\s*dana|bandar\s*online|pragmatic|pg\s*soft|zeus\s*slot|olympus\s*slot)\b/i,
    ],
  },
  {
    label: 'mengandung konten dewasa atau pornografi',
    patterns: [
      /\b(bokep|porn|porno|xxx|nsfw|18\+|hentai|jav|vcs|open\s*bo|esek|bugil|telanjang|sex\s*video|adult\s*video|webcam\s*sex)\b/i,
    ],
  },
  {
    label: 'terindikasi phishing, malware, penipuan, atau investasi bodong',
    patterns: [
      /\b(phishing|malware|ransomware|keylogger|trojan|sadap\s*wa|hack\s*akun|hack\s*ig|hack\s*fb|pinjol\s*ilegal|uang\s*gaib|pesugihan|investasi\s*bodong|skema\s*ponzi|money\s*game|lipat\s*ganda\s*uang|saldo\s*dana\s*kaget\s*palsu|undian\s*berhadiah\s*resmi)\b/i,
      /\.(exe|bat|cmd|scr|msi|vbs|ps1)(\?|$)/i,
    ],
  },
  {
    label: 'mengandung barang ilegal atau layanan terlarang',
    patterns: [
      /\b(narkoba|narkotika|sabu|ganja|ekstasi|kokain|heroin|senjata\s*api\s*ilegal|senpi\s*ilegal|uang\s*palsu|ijazah\s*palsu|ktp\s*palsu|sim\s*tembak|carding|cvv\s*dump)\b/i,
    ],
  },
];

export function moderateAdWithoutApiKey(
  payload: AdModerationPayload
): AdModerationVerdict {
  const combinedText = [
    payload.title,
    payload.description,
    payload.targetUrl,
  ]
    .join(' ')
    .normalize('NFKC');

  for (const category of BLOCKED_CATEGORIES) {
    for (const regex of category.patterns) {
      if (regex.test(combinedText)) {
        return {
          aman: false,
          alasan: category.label,
        };
      }
    }
  }

  return {
    aman: true,
    alasan: 'Iklan aman dan memenuhi kebijakan jaringan KielAds.',
  };
}
