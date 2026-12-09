/**
 * Bilingual interactive usage guides (Hinglish & English) for every user-facing
 * RoomKhata section, modal, and workflow.
 */

export const SECTION_GUIDES = {
  dashboard_overview: {
    key: 'dashboard_overview',
    order: 1,
    iconName: 'dashboard',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Room Ledger Overview',
      badge: 'Dashboard Home',
      summary:
        'Yeh poore mahine ke room kharche ka master summary card hai — Rent, Shared Shop, Exit Pool aur Kitna Collection hua sab ek jagah dikhta hai.',
      steps: [
        'Upar left corner mein current mahine ka naam aur aapka role (Admin ya Member) dikhta hai.',
        'Hero card mein Total Net Pool, Collection %, aur ab tak kitna jama hua vs pending hai vo check karein.',
        'Naya mahina shuru hone par Admin "Clone Month" button se saare roommates aur rent settings bina purane bills ke next month mein copy kar sakta hai.',
      ],
      formula: {
        label: 'Master Room Pool',
        expression: 'Total Collection = Base Rent + Shared Shop + Personal Udhaar + Exit Pool − Paid Direct',
        example: 'Example: ₹12,000 Rent + ₹3,000 Rashan = ₹15,000 total room pool.',
      },
      tips: [
        'Month badalne ke liye top bar ke Month selector par tap karein.',
        'Roommates apna final payable aur receipt explanation seedha niche balances card se dekh sakte hain.',
      ],
    },
    en: {
      title: 'Room Ledger Overview',
      badge: 'Dashboard Home',
      summary:
        'Your monthly command center showing combined Rent, Shared Shop bills, Exit Pool, and collection progress at a glance.',
      steps: [
        'Check the active billing month and your role badge (Admin or Member) at the top.',
        'Review Total Collection, collected vs. pending totals, and category allocation bar.',
        'When a new month starts, Room Admin can click "Clone Month" to carry over roster & rent cleanly without copying last month’s bills.',
      ],
      formula: {
        label: 'Master Room Pool',
        expression: 'Total Collection = Base Rent + Shared Shop + Personal Udhaar + Exit Pool − Paid Direct',
        example: 'Example: ₹12,000 Rent + ₹3,000 Grocery = ₹15,000 total pool.',
      },
      tips: [
        'Switch between previous or future months anytime using the top Month dropdown.',
        'Any edits made by Admin are logged transparently in Trends & Logs.',
      ],
    },
  },

  dashboard_balances: {
    key: 'dashboard_balances',
    order: 2,
    iconName: 'users',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Roommate Balances',
      badge: 'Who Owes What',
      summary:
        'Yahan har active roommate ka exact payable ya refund amount dikhta hai. Kisi bhi naam par tap karke uska poora breakdown dekh sakte hain.',
      steps: [
        'All / Pending / Paid tabs se filter karein ki kisne payment kar di hai aur kiska baaki hai.',
        'Kisi roommate card par click karein — Hinglish receipt breakdown turant khul jayega.',
        'Admin ek tap mein Paid/Pending status toggle kar sakta hai; jinhone bill khud pay kiya unhe "Get Refund ₹" badge dikhta hai.',
      ],
      formula: {
        label: 'Per-Member Share Formula',
        expression: 'Payable = Rent Hissa + Shared Shop + Personal Udhaar + Pool − Paid By You',
        example: 'Agar Rohit ka share ₹4,000 tha par usne ₹500 gas khud pay ki, to net payable ₹3,500 hoga.',
      },
      tips: [
        'Inactive members split se exclude rehte hain aur unka share ₹0 rehta hai.',
        'Get Refund tab dikhta hai jab kisi member ka Paid Direct uske total share se zyada ho.',
      ],
    },
    en: {
      title: 'Roommate Balances',
      badge: 'Member Split',
      summary:
        'Live per-member payable and refund breakdown. Tap any roommate row to inspect exact itemized charges.',
      steps: [
        'Use All / Pending / Paid pills to filter pending payers cleanly.',
        'Click any roommate row to read their itemized Rent, Shop, Udhaar, and Direct-Paid credit receipt.',
        'Room Admin can toggle payment status; members who paid more than their share display a "Get Refund" credit.',
      ],
      formula: {
        label: 'Per-Member Share Formula',
        expression: 'Payable = Rent Share + Shared Shop + Personal Udhaar + Exit Pool − Paid Direct',
        example: 'If share is ₹4,000 and member paid ₹500 gas out-of-pocket, net payable becomes ₹3,500.',
      },
      tips: [
        'Inactive members remain in history but owe ₹0.',
        'Direct out-of-pocket reimbursements deduct automatically.',
      ],
    },
  },

  dashboard_recent_bills: {
    key: 'dashboard_recent_bills',
    order: 3,
    iconName: 'receipt',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Recent Room Bills',
      badge: 'Live Feed',
      summary:
        'Current month ke latest Shared Shop bills aur Personal Udhaar entries ka quick preview.',
      steps: [
        'Har bill ke samne uski category (Shared vs Personal) aur amount dikhta hai.',
        'Poori bill list dekhne, search karne, ya naya bill add karne ke liye "View all →" par tap karein.',
      ],
      tips: [
        'Agar bill par "Paid by ..." dikh raha hai, matlab us member ko automatic reimbursement credit mila hai.',
      ],
    },
    en: {
      title: 'Recent Room Bills',
      badge: 'Live Feed',
      summary:
        'Quick preview of the latest shared room groceries and personal udhaar items added to this month.',
      steps: [
        'Review item note, Shared vs. Personal tag, and amount at a glance.',
        'Tap "View all →" to open Add Expense & Receipt Ledger for full search, filters, and editing.',
      ],
      tips: [
        'Entries marked "Paid by Member" automatically credit that payer in Settlement calculations.',
      ],
    },
  },

  expenses_rent_setup: {
    key: 'expenses_rent_setup',
    order: 4,
    iconName: 'rent',
    roleScope: { hi: 'Room Admin Only', en: 'Room Admin Only' },
    hi: {
      title: 'Monthly Room Rent & Split',
      badge: 'Rent Setup',
      summary:
        'Yahan Admin poore kamre/flat ka Total Rent aur kitne hisson mein divide karna hai (Split Count) set karta hai.',
      steps: [
        'Total Rent (₹) box mein mahine ka total rent daalein.',
        'Split Count mein number daalein (generally active roommates jitna, par agar ek bed khali hai to custom number bhi rakh sakte hain).',
        '"Update Rent" dabate hi har active member ka Base Rent automatic calculate ho jaata hai.',
      ],
      formula: {
        label: 'Base Rent Per Head',
        expression: 'Base Rent = Total Rent ÷ Split Count',
        example: '₹12,000 Rent ÷ 4 Split Count = ₹3,000 per roommate.',
      },
      tips: [
        'Roommate Roster kholne ke liye top-right "Rent & Roster Setup" button use karein.',
        'Split Count aur Active Members alag rakhne se vacant-bed rent adjustment aasan hota hai.',
      ],
    },
    en: {
      title: 'Monthly Room Rent & Split',
      badge: 'Rent Setup',
      summary:
        'Configure total monthly room rent and the divisor (Split Count) used for base rent per active member.',
      steps: [
        'Enter the full room or flat Total Rent (₹).',
        'Set Split Count (usually equals active roommates, or adjust manually for vacant beds).',
        'Click "Update Rent" to immediately recalculate every active roommate’s Base Rent.',
      ],
      formula: {
        label: 'Base Rent Per Head',
        expression: 'Base Rent = Total Rent ÷ Split Count',
        example: '₹12,000 ÷ 4 = ₹3,000 per member.',
      },
      tips: [
        'Base rent is locked in only for active members in your roster.',
      ],
    },
  },

  expenses_roster: {
    key: 'expenses_roster',
    order: 5,
    iconName: 'users',
    roleScope: { hi: 'Room Admin Only', en: 'Room Admin Only' },
    hi: {
      title: 'Roommate Roster',
      badge: 'Members & Logins',
      summary:
        'Kamre ke saare roommates ko yahan add, active/inactive toggle, aur unka login account create kiya jaata hai.',
      steps: [
        'Naya member jodne ke liye Roommate Name aur WhatsApp number daal kar "+ Add" dabayein.',
        'Switch OFF karne par member temporarily split se bahar ho jaata hai (₹0 share) bina purana record delete kiye.',
        '🔑 Key icon par tap karke us roommate ke liye alag Email + Password login banayein taaki vo apna phone se hisaab aur Room Chat dekh sake.',
      ],
      tips: [
        'WhatsApp number save karne se PDF Studio se 1-click WhatsApp payment slip aur Room Chat call shortcut milta hai.',
        'Garbage icon (🗑️) dabane se member current cycle ke roster se hat jaata hai.',
      ],
    },
    en: {
      title: 'Roommate Roster',
      badge: 'Members & Logins',
      summary:
        'Add flatmates, toggle active/inactive participation for the month, and provision dedicated login accounts.',
      steps: [
        'Type Name and optional WhatsApp number, then tap "+ Add".',
        'Flip the switch OFF to pause someone from this month’s split without deleting their record.',
        'Tap the 🔑 Key icon on any member pill to generate their RoomKhata login email & password.',
      ],
      tips: [
        'Saving WhatsApp numbers enables 1-tap WhatsApp bill sharing in PDF & UPI Studio.',
      ],
    },
  },

  expenses_composer: {
    key: 'expenses_composer',
    order: 6,
    iconName: 'shop',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Log Cycle Expense (Shared vs Udhaar)',
      badge: 'Add Bills',
      summary:
        'Shared Rashan/Wi-Fi/Gas bills aur kisi ek roommate ka Personal Udhaar yahan add hota hai.',
      steps: [
        '"Shared Bill" chunein jab bill room ke sabhi ya selected logo mein divide hona ho; "Personal Udhaar" chunein jab kharcha sirf ek member ke account mein likhna ho.',
        'Amount, Date aur Item Note likhein (jaise "Sabzi & Milk" ya "Gas Cylinder").',
        'Bahut Zaroori: "Paid By" mein Room Fund (shared) ya us member ka naam chunein jisne apni jeb se pay kiya — use instant cashback credit milega!',
        'Agar Shared Bill sirf kuch logo ne khaya (jaise Paneer sirf 3 logo ne), to Split Among checkboxes se sirf unhi ko select karein.',
      ],
      formula: {
        label: 'Paid-By Credit Logic',
        expression: 'Net Bill Impact = Your Split Share − Amount You Paid Out-of-Pocket',
        example: '4 logo mein ₹800 rashan Arjun ne pay kiya: Arjun ka hissa ₹200 par credit -₹800 = -₹600 kam dene honge!',
      },
      tips: [
        'Admin saare receipts edit/delete kar sakta hai; members sirf apni add ki hui entry edit/delete kar sakte hain.',
      ],
    },
    en: {
      title: 'Log Cycle Expense (Shared vs. Udhaar)',
      badge: 'Add Bills',
      summary:
        'Record shared room groceries/utilities or individual member udhaar entries with automatic payer reimbursement.',
      steps: [
        'Pick "Shared Bill" to split across all or selected flatmates, or "Personal Udhaar" to assign to one person.',
        'Enter Amount (₹), Date, and clear Item Note.',
        'Set "Paid By" to the roommate who paid upfront so they automatically get reimbursed in Settlement calculations.',
        'Optional: Use Split Among checkboxes to exclude roommates who did not share a specific item.',
      ],
      formula: {
        label: 'Out-of-Pocket Reimbursement',
        expression: 'Member Net Adjustment = Split Share − Direct Paid Amount',
        example: '₹800 grocery split 4 ways (₹200/head) paid by Arjun credits Arjun -₹800 (+₹600 net benefit).',
      },
      tips: [
        'Members can log shared or personal bills directly, and edit/delete receipts they added.',
      ],
    },
  },

  expenses_ledger: {
    key: 'expenses_ledger',
    order: 7,
    iconName: 'receipt',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Receipt Ledger',
      badge: 'Bill History',
      summary:
        'Mahine ke saare bills aur udhaar entries ko date ke hisaab se dekhne, search aur edit karne ki jagah.',
      steps: [
        'All / Shared / Udhaar pills se filter karein aur search bar se item ya payer dhoondhein.',
        'Payer badge aur custom Split count check karein taaki har entry 100% clear rahe.',
        'Pencil icon (✏️) se bill edit aur Trash icon (🗑️) se delete karein.',
      ],
      tips: [
        'Delete ya Edit karne par automatic Audit Log record banta hai jise koi bhi roommate Trends & Logs mein dekh sakta hai.',
      ],
    },
    en: {
      title: 'Receipt Ledger',
      badge: 'Bill History',
      summary:
        'Chronological feed of every bill and udhaar in the active cycle with search, filters, edit, and delete controls.',
      steps: [
        'Filter between All, Shared, and Udhaar entries or search by item/payer name.',
        'Verify who paid and how many members split each line item.',
        'Use Edit (✏️) or Delete (🗑️) on authorized receipts.',
      ],
      tips: [
        'All edits and deletions are automatically recorded in the room Audit Trail.',
      ],
    },
  },

  my_wallet_overview: {
    key: 'my_wallet_overview',
    order: 8,
    iconName: 'wallet',
    roleScope: { hi: '100% Private (Sirf Aapka)', en: '100% Private Wallet' },
    hi: {
      title: 'My Personal Hisaab (Private)',
      badge: 'Personal Wallet',
      summary:
        'Yeh aapka private wallet hai — ghar se mile paise (+ Aaya) aur aapke personal kharche (- Kharch) sirf aapko dikhte hain, room mates ko nahi!',
      steps: [
        'Top month selector (< Month >) ya "Weekly / This Month" se alag-alag samay ka hisaab dekhein.',
        'Aaya (+), Kharch (-), Net Balance aur Monthly Budget progress bar live update hote hain.',
        '"Budget Limit" set karke control rakhein ki mahine ka personal spend cross na ho.',
      ],
      formula: {
        label: 'Personal Net Savings',
        expression: 'Net Balance = Total +Aaya (Income) − Total -Kharch (Expenses)',
        example: '₹8,000 Ghar se Aaya − ₹3,250 Personal Kharch = ₹4,750 Net Savings.',
      },
      tips: [
        'Aapka Personal Hisaab Room Rent ya Roommates ke Shared Ledger mein add nahi hota.',
      ],
    },
    en: {
      title: 'My Personal Hisaab (Private)',
      badge: 'Personal Wallet',
      summary:
        'Your private money tracker for pocket money, inflows, and personal daily spending — completely hidden from roommates.',
      steps: [
        'Switch months with < / > arrows or toggle Weekly vs. Monthly views.',
        'Monitor + Aaya (Inflow), - Kharch (Expense), Net Balance, and your Monthly Budget bar.',
        'Set a Monthly Budget limit to get visual alerts when spending crosses 80% or 100%.',
      ],
      formula: {
        label: 'Personal Net Balance',
        expression: 'Net Balance = Total Inflow (+Aaya) − Total Spend (-Kharch)',
        example: '₹8,000 allowance − ₹3,250 spent = ₹4,750 remaining.',
      },
      tips: [
        'Personal Wallet data is isolated to your own user account and never affects shared room splits.',
      ],
    },
  },

  my_wallet_composer: {
    key: 'my_wallet_composer',
    order: 9,
    iconName: 'plus',
    roleScope: { hi: 'Private Wallet', en: 'Private Wallet' },
    hi: {
      title: 'Add Entry (+Aaya / -Kharch)',
      badge: 'Quick Entry',
      summary:
        'Rozmarra ki chai, metro, recharge, shopping ya ghar/dost se aaya paisa 5 second mein record karein.',
      steps: [
        'Tab chunein: "Kharch Kiya (-)" ya "Paisa Aaya (+)".',
        'Category select karein (Food, Travel, Shopping, Bills, Health, Pocket Money, Friend Return).',
        'Payment Mode (UPI / Cash / Card), Amount aur Date bhar kar save karein.',
      ],
      tips: [
        'Mobile par neeche floating "+ Kharch (-)" aur "+ Aaya (+)" buttons se aur fast entry hoti hai.',
      ],
    },
    en: {
      title: 'Add Entry (+Aaya / -Kharch)',
      badge: 'Quick Entry',
      summary:
        'Fast entry form for daily personal expenses and pocket-money or friend-return inflows.',
      steps: [
        'Choose "Kharch Kiya (-)" for spend or "Paisa Aaya (+)" for money received.',
        'Pick a category and payment mode (UPI, Cash, or Card).',
        'Enter Title, Amount, and Date to log immediately.',
      ],
      tips: [
        'Quick mobile shortcuts let you jump straight to +Inflow or -Expense.',
      ],
    },
  },

  my_wallet_breakdown: {
    key: 'my_wallet_breakdown',
    order: 10,
    iconName: 'trend',
    roleScope: { hi: 'Private Analytics', en: 'Private Analytics' },
    hi: {
      title: 'Kaha Se Aaya & Kaha Kharcha Hua',
      badge: 'Category Breakdown',
      summary:
        'Decide karein kis category par sabse zyada paisa ja raha hai ya kis source se paisa aaya.',
      steps: [
        'Kharcha vs Aaya switch karke category-wise percentage bars dekhein.',
        'Neeche UPI / Cash / Card mode totals check karein.',
        'Kisi bhi category bar par click karke niche History ko us category se filter kar sakte hain.',
      ],
      tips: [
        'Filter hatane ke liye "Clear ×" button tap karein.',
      ],
    },
    en: {
      title: 'Income & Expense Breakdown',
      badge: 'Category Insights',
      summary:
        'Visual breakdown showing top spending categories and inflows split across UPI, Cash, and Card.',
      steps: [
        'Toggle between Kharch (Spending) and Aaya (Income) breakdowns.',
        'Inspect UPI, Cash, and Card totals at the bottom of the card.',
        'Click any category bar to filter your transaction history instantly.',
      ],
      tips: [
        'Tap "Clear ×" whenever you want to return to full transaction history.',
      ],
    },
  },

  my_wallet_history: {
    key: 'my_wallet_history',
    order: 11,
    iconName: 'ledger',
    roleScope: { hi: 'Private History', en: 'Private History' },
    hi: {
      title: 'Personal Transaction History',
      badge: 'Search & Edit',
      summary:
        'Aapki saari personal entries ki searchable timeline jahan se entry edit ya delete ki ja sakti hai.',
      steps: [
        'All / Kharch / Aaya tabs ya search box se koi bhi purana kharch dhoondhein.',
        'Kisi bhi row ko edit (✏️) ya remove (🗑️) kar sakte hain.',
      ],
      tips: [
        'Har entry par UPI/Cash/Card badge dikhta hai taaki cash vs bank reconcile karna easy ho.',
      ],
    },
    en: {
      title: 'Personal Transaction History',
      badge: 'Search & Edit',
      summary:
        'Searchable ledger of your private expenses and inflows with edit and delete controls.',
      steps: [
        'Filter All / Expenses / Income or search by title, note, or payment mode.',
        'Click Edit or Delete on any entry to adjust records.',
      ],
      tips: [
        'Use the top period selector to check older months anytime.',
      ],
    },
  },

  exit_pool_splitter: {
    key: 'exit_pool_splitter',
    order: 12,
    iconName: 'pool',
    roleScope: { hi: 'Admin Setup • Member View', en: 'Admin Setup • Member View' },
    hi: {
      title: 'Exit Pool & Loan Splitter',
      badge: 'Move-Out Settlement',
      summary:
        'Jab koi roommate beech mahine ya month end mein room chhodta hai, uska Deposit waapas dene aur purana loan cut karne ka calculator.',
      steps: [
        'Exited Roommate ka Naam, Deposit Given (₹) aur Old Loan / Due (₹) daalein.',
        'System automatically Net Exit Pool (Deposit − Old Loan) nikalta hai.',
        '"Split Evenly" dabayein ya har bache hue roommate ka custom pool adjustment bhar kar Save karein.',
      ],
      formula: {
        label: 'Net Exit Pool Equation',
        expression: 'Net Pool = Exited Member Deposit − Old Loan → Divided across Remaining Roommates',
        example: 'Deposit ₹3,000 − Old Loan ₹500 = ₹2,500 Net Pool (5 logo mein ₹500 each adjustment).',
      },
      tips: [
        'Roommates yeh calculation read-only dekh sakte hain; edit sirf Room Admin kar sakta hai.',
      ],
    },
    en: {
      title: 'Exit Pool & Loan Splitter',
      badge: 'Move-Out Math',
      summary:
        'Handles move-out settlements cleanly by deducting pending loans from deposit and allocating net adjustments across staying roommates.',
      steps: [
        'Enter the departing roommate’s name, Deposit amount, and any Old Loan balance.',
        'Review Net Exit Pool (Deposit − Old Loan).',
        'Click Split Evenly or set custom per-member allocations, then save.',
      ],
      formula: {
        label: 'Net Exit Pool Equation',
        expression: 'Net Exit Pool = Deposit Given − Old Loan Due',
        example: '₹3,000 Deposit − ₹500 Old Loan = ₹2,500 allocated ₹500 each across 5 roommates.',
      },
      tips: [
        'Allocations reflect directly inside Dashboard Balances, Settlements, and Hinglish PDF Slips.',
      ],
    },
  },

  settlements_overview: {
    key: 'settlements_overview',
    order: 13,
    iconName: 'ledger',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Member Settlement Ledger',
      badge: 'Monthly Collection',
      summary:
        'Poore mahine ka collection status — kitna jama hua, kitna pending hai, aur kis member ka balance baaki hai.',
      steps: [
        'Collected vs Pending totals aur green progress bar par room collection progress dekhein.',
        'Pending First / Highest Due / A–Z buttons se table ya cards ko sort karein.',
      ],
      tips: [
        'Collect karne ke liye PDF & UPI Studio se sabko 1-click Hinglish QR slip bhej sakte hain.',
      ],
    },
    en: {
      title: 'Member Settlement Ledger',
      badge: 'Collection Tracker',
      summary:
        'Overview of total room dues, collected cash, pending balance, and collection progress percentage.',
      steps: [
        'Check Total Net Pool, Collected, and Pending figures cleanly.',
        'Sort members using Pending First, Highest Due, or A–Z pills.',
      ],
      tips: [
        'Pair with PDF & UPI QR Studio to dispatch Hinglish slips over WhatsApp.',
      ],
    },
  },

  settlements_members: {
    key: 'settlements_members',
    order: 14,
    iconName: 'check',
    roleScope: { hi: 'Admin Action • Member View', en: 'Admin Action • Member View' },
    hi: {
      title: 'Itemized Dues & Partial Payments',
      badge: 'Part-Pay & Verify',
      summary:
        'Har member ke Rent, Pool, Shared Shop, Personal Udhaar aur Paid Direct credit ka column-by-column hisaab aur Partial Paid tracking.',
      steps: [
        'Har roommate ki row mein Base Rent + Pool Adj + Shared Shop + Personal − Paid Direct dekhein.',
        'Agar kisi ne aadhe paise diye hain (jaise ₹4,000 mein se ₹1,500), to Admin "Partial Paid (₹)" box mein ₹1,500 daal sakta hai — bacha Balance Due automatic update ho jayega.',
        'Poori payment milte hi Status button par tap karke PENDING se PAID mark karein.',
      ],
      tips: [
        'Agar kisi ko refund milna hai, uska Balance Due ₹0 dikhta hai aur Paid Direct credit highlighted hota hai.',
      ],
    },
    en: {
      title: 'Itemized Dues & Partial Payments',
      badge: 'Part-Pay & Verify',
      summary:
        'Column-by-column ledger breakdown with installment tracking (Partial Paid) and Paid/Pending verification.',
      steps: [
        'Inspect Base Rent, Pool Adj., Shared Shop, Personal Udhaar, and Paid Direct credit per roommate.',
        'Room Admin can enter partial payments in ₹ — Remaining Balance Due updates automatically.',
        'Click the status pill to mark full settlement as PAID once cleared.',
      ],
      tips: [
        'All payment status changes automatically log to Audit History.',
      ],
    },
  },

  pdf_master_report: {
    key: 'pdf_master_report',
    order: 15,
    iconName: 'pdf',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Master Monthly Report & WhatsApp Summary',
      badge: 'Export & Share',
      summary:
        'Pure mahine ka complete ledger PDF aur WhatsApp group mein paste karne wala summary message 1 click mein generate karein.',
      steps: [
        'Group mein seedha text summary bhejne ke liye "WhatsApp" copy button dabayein aur group mein paste karein.',
        'Proof aur archive ke liye "Master PDF" dabakar poore month ki itemized statement PDF download karein.',
      ],
      tips: [
        'Master PDF mein member summary table, har roommate ki shop receipts, aur settlement status ek saath hota hai.',
      ],
    },
    en: {
      title: 'Master Monthly Report & WhatsApp Summary',
      badge: 'Export & Share',
      summary:
        'Generate a full multi-page monthly settlement PDF or copy a formatted WhatsApp room summary in one click.',
      steps: [
        'Tap "WhatsApp" to copy a formatted text summary with per-member dues and UPI ID.',
        'Tap "Master PDF" to export the complete monthly statement with itemized bills.',
      ],
      tips: [
        'Great for monthly flatmate group transparency and landlord archives.',
      ],
    },
  },

  pdf_upi_slips: {
    key: 'pdf_upi_slips',
    order: 16,
    iconName: 'qr',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'UPI QR & Individual Hinglish Slips',
      badge: 'Fast UPI Collection',
      summary:
        'Har roommate ke liye uske exact pending ₹ amount wala dynamic UPI QR code aur Hinglish explanation PDF.',
      steps: [
        'Pehle apna Admin UPI ID Profile Settings ya settings mein save karein taaki QR codes valid bane.',
        'Kisi bhi member ke QR thumbnail par tap karke bada UPI QR code kholein ya "Hinglish Slip" PDF download karein.',
        '"WhatsApp" button se us member ka slip aur message direct chat mein khol kar bhej dein.',
      ],
      tips: [
        'QR code scan karte hi GPay / PhonePe / Paytm mein roommate ka exact payable amount auto-fill ho jaata hai!',
        '"View split formula" tap karke mobile par Hinglish explanation line bhi padh sakte hain.',
      ],
    },
    en: {
      title: 'UPI QR & Individual Hinglish Slips',
      badge: 'Fast UPI Collection',
      summary:
        'Auto-generated dynamic UPI payment QRs pre-filled with each member’s exact due amount plus personalized Hinglish slip PDFs.',
      steps: [
        'Ensure your Room Admin UPI ID is saved in Profile Settings so generated QRs route payments correctly.',
        'Tap any member’s QR code to enlarge for scanning, or click "Hinglish Slip" for their individual receipt PDF.',
        'Use the "WhatsApp" button to dispatch individual reminders directly.',
      ],
      tips: [
        'Scanning the dynamic QR pre-fills both the exact INR payable and month note in UPI apps.',
      ],
    },
  },

  analytics_chart: {
    key: 'analytics_chart',
    order: 17,
    iconName: 'trend',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: '6-Month Rent vs. Grocery Spend Chart',
      badge: 'Spending Trends',
      summary:
        'Pichle 6 mahino mein Rent aur Shop/Udhaar kharcha kaise badla — visual comparison aur monthly averages.',
      steps: [
        'Top-right pills se "Side-by-Side" (alag bars) ya "Stacked" (total spend bar + gold trend line) mode chunein.',
        'Kisi bhi mahine ke bar par tap karein — neeche inspection strip mein exact Rent, Shop aur Total dikhega.',
      ],
      tips: [
        'Active mahine ke neeche gold indicator mark hota hai.',
      ],
    },
    en: {
      title: '6-Month Rent vs. Grocery Spend Chart',
      badge: 'Spending Trends',
      summary:
        'Compare Rent against Grocery/Udhaar spending over up to 6 billing cycles with monthly averages.',
      steps: [
        'Switch between Side-by-Side and Stacked chart views (Stacked adds a total spend trendline).',
        'Click any month column to inspect its exact Rent, Shop, and Combined totals.',
      ],
      tips: [
        'On mobile, tap "Show 6-Month Totals & Average" to view cumulative stats.',
      ],
    },
  },

  analytics_audit_log: {
    key: 'analytics_audit_log',
    order: 18,
    iconName: 'audit',
    roleScope: { hi: 'Transparency Log', en: 'Transparency Log' },
    hi: {
      title: 'Activity & Edit Audit Log',
      badge: 'Full Accountability',
      summary:
        'Har rent change, naya bill, edit, delete ya payment update timestamp aur old → new value ke saath yahan record hota hai.',
      steps: [
        'Check karein kis date/time par kaunsa bill ya rent modify hua.',
        'Old value (crossed) → New value (green) se koi bhi roommate 100% verify kar sakta hai ki hisaab bilkul fair hai.',
      ],
      tips: [
        'Mobile par compact rakhne ke liye "Show Audit Logs" button tap karke timeline kholein.',
      ],
    },
    en: {
      title: 'Activity & Edit Audit Log',
      badge: 'Full Accountability',
      summary:
        'Chronological accountability timeline recording rent updates, receipts added/edited/deleted, and payment status changes.',
      steps: [
        'Inspect exact action type, field name, and timestamp for every cycle modification.',
        'Compare before vs. after values so roommates stay 100% confident in every rupee.',
      ],
      tips: [
        'Shows Peak Spend Month automatically when activity logs are present.',
      ],
    },
  },

  room_chat_studio: {
    key: 'room_chat_studio',
    order: 19,
    iconName: 'chat',
    roleScope: { hi: 'Admin & Signed-in Roommates', en: 'Admin & Signed-in Roommates' },
    hi: {
      title: 'Room Chat Studio (Polls, Bills & UPI)',
      badge: 'Live Room Chat',
      summary:
        'Roommates ke saath real-time baatchit, dinner/rashan polls, receipt photos, bill cards aur UPI reminders bhejne ka side drawer.',
      steps: [
        'Neeche "+" button dabakar 📊 Poll banayein, 🧾 Bill Card share karein, 💸 UPI Nudge bhejein, ya 📷 Receipt Photo upload karein.',
        'Admin shared Bill Card par "+ Log in Khata" dabakar bill ko seedha mahine ke ledger mein add kar sakta hai.',
        'Top "👥" icon se saare roommates ka live due status aur @mention list dekhein; 🔍 icon se purane messages search karein.',
      ],
      tips: [
        'Quick Hinglish reply chips ("Paid ✅", "Aata hoon 🏃") se fast reply karein.',
        'Desktop par ⤢ expand icon se chat drawer ko chauda (wide mode) bhi kar sakte hain.',
      ],
    },
    en: {
      title: 'Room Chat Studio (Polls, Bills & UPI)',
      badge: 'Live Room Chat',
      summary:
        'Real-time roommate side drawer with interactive polls, shareable bill cards, receipt photo uploads, and UPI nudges.',
      steps: [
        'Tap "+" at the bottom to create a 📊 Poll, share a 🧾 Bill Card, send a 💸 UPI Nudge, or upload a 📷 Photo.',
        'Room Admin can click "+ Log in Khata" right on a shared Bill Card to add it to the monthly ledger.',
        'Tap "👥" in the header to view member due status and @tag flatmates cleanly.',
      ],
      tips: [
        'Admin can pin official room notices to keep important reminders locked at the top.',
      ],
    },
  },

  navbar_month_picker: {
    key: 'navbar_month_picker',
    order: 20,
    iconName: 'calendar',
    roleScope: { hi: 'Admin & Roommates', en: 'Admin & Roommates' },
    hi: {
      title: 'Billing Month Switcher & Picker',
      badge: 'Month Control',
      summary:
        'Alag-alag mahino ka purana ya current khata switch karne aur naya custom month banane ka menu.',
      steps: [
        'Login hone par system automatic aaj ke current calendar month par open hota hai.',
        'Kisi purane mahine ka statement dekhne ke liye dropdown se month select karein.',
        'Admin "Add / Pick Any Month" se koi bhi specific month/year add ya switch kar sakta hai (optional pichla roster copy karke).',
      ],
      tips: [
        '"Clone to Next Month" use karne se agle mahine ka ledger bina purane kharcho ke ready ho jaata hai.',
      ],
    },
    en: {
      title: 'Billing Month Switcher & Picker',
      badge: 'Month Control',
      summary:
        'Switch cleanly across past or active monthly billing cycles, or initialize any new month/year cycle.',
      steps: [
        'Upon login, RoomKhata automatically selects the current calendar month.',
        'Use the top dropdown to revisit any archived month’s receipts and PDFs.',
        'Room Admin can pick "Add / Pick Any Month" to open a specific month and optionally copy current rent & roster.',
      ],
      tips: [
        'Always verify you are in the right month before adding new bills!',
      ],
    },
  },

  profile_settings: {
    key: 'profile_settings',
    order: 21,
    iconName: 'user',
    roleScope: { hi: 'Account Settings', en: 'Account Settings' },
    hi: {
      title: 'Profile, UPI ID & Room Invite',
      badge: 'My Account',
      summary:
        'Apni profile photo (DP), naam, WhatsApp number, UPI ID (QR collection ke liye) aur emergency info manage karein.',
      steps: [
        'DP upload karne aur Naam/WhatsApp update karne ke baad "Save Profile" zaroor dabayein.',
        'Admin "UPI ID" field mein apni VPA (e.g., name@okicici) bhar kar saare roommates ke dynamic QR codes activate kar sakta hai.',
        'Top ke Room ID pill par tap karke ya Invite button se roommates ke saath room details share karein.',
      ],
      tips: [
        'Roommate account wale users apni personal wallet backup aur emergency contact bhi save rakh sakte hain.',
      ],
    },
    en: {
      title: 'Profile, UPI ID & Room Invite',
      badge: 'My Account',
      summary:
        'Manage your display photo, name, WhatsApp number, Room Admin UPI ID, and emergency contact profile.',
      steps: [
        'Upload your DP or edit Name/WhatsApp details, then click "Save Profile".',
        'Room Admin sets the room UPI ID here so PDF Studio generates valid payment QR codes automatically.',
        'Copy your Room ID pill to share workspace details.',
      ],
      tips: [
        'Emergency Contact & Blood Group stay safely visible on your profile card.',
      ],
    },
  },

  admin_hub: {
    key: 'admin_hub',
    order: 22,
    iconName: 'shield',
    roleScope: { hi: 'Privileged Room Admin', en: 'Privileged Room Admin' },
    hi: {
      title: 'Admin Command Hub',
      badge: 'Room Head Controls',
      summary:
        'Roommates ke login accounts, password vault, Switch View inspection, access lock aur JSON backup manage karne ka hub.',
      steps: [
        'Roommate login accounts ke status aur saved credentials manage karein.',
        '"Switch View" se kisi roommate ke view mein jakar verify ya assist karein (uppar banner se Admin view par wapas aayein).',
        '"Backup JSON" se poore room data ka offline backup download kar sakte hain ya official announcement broadcast kar sakte hain.',
      ],
      tips: [
        'Account Disable karne se roommate login temporary ruk jaata hai bina uska purana khata delete kiye.',
      ],
    },
    en: {
      title: 'Admin Command Hub',
      badge: 'Room Head Controls',
      summary:
        'Centralized panel for inspecting roommate credentials, previewing member views, managing login access, and exporting backups.',
      steps: [
        'Review created roommate logins and manage credentials safely.',
        'Use "Switch View" to inspect or assist a roommate view, then exit cleanly from the top banner.',
        'Export a full room JSON backup or broadcast an official notice to Room Chat.',
      ],
      tips: [
        'Disabling a member blocks login access without removing their billing history.',
      ],
    },
  },
};

export const ORDERED_GUIDES = Object.values(SECTION_GUIDES).sort((a, b) => a.order - b.order);
