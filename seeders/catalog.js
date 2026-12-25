/**
 * Demo catalogue. Prices are in whole currency units here and converted to minor units by seed.js.
 * Specifications, prices and stock are illustrative: check them against the manufacturer's data
 * sheet and your own price list before selling anything.
 */
export const brands = ['Canon', 'Ricoh', 'Konica Minolta', 'Kyocera', 'Sharp', 'Xerox', 'HP', 'Brother', 'Epson', 'Fujitsu'];

const copierSpecs = ['Printing speed (PPM)', 'Print resolution', 'Paper size', 'Duplex printing', 'Connectivity', 'Paper capacity', 'Monthly duty cycle', 'Color or monochrome', 'Supported paper types'];
const printerSpecs = ['Printing speed (PPM)', 'Print resolution', 'Paper size', 'Duplex printing', 'Connectivity', 'Paper capacity', 'Color or monochrome'];
const scannerSpecs = ['Scanning speed', 'Optical resolution', 'Document feeder', 'Document size', 'Connectivity'];
const supplySpecs = ['Color', 'Page yield', 'Compatible with', 'Type'];

export const categories = [
  { name: 'Photocopier Machines', group: 'photocopiers', image: 'ir2630-b', description: 'A3 copy, print and scan systems for busy offices.', specTemplate: copierSpecs },
  { name: 'Multifunction Printers', group: 'printers', image: 'mfp-hp-b', description: 'Print, copy and scan from one desktop machine.', specTemplate: copierSpecs },
  { name: 'Laser Printers', group: 'printers', image: 'laser-hp-b', description: 'Fast, sharp text at a low cost per page.', specTemplate: printerSpecs },
  { name: 'Inkjet Printers', group: 'printers', image: 'ink-epson-b', description: 'Color documents and photos with refillable tanks.', specTemplate: printerSpecs },
  { name: 'Scanners', group: 'scanners', image: 'scan-fi-b', description: 'Turn paper files into searchable documents.', specTemplate: scannerSpecs },
  { name: 'Toner Cartridges', group: 'supplies', image: 'toner-hp-b', description: 'Toner for laser printers and photocopiers.', specTemplate: supplySpecs },
  { name: 'Ink Cartridges', group: 'supplies', image: 'ink-bottles-b', description: 'Ink bottles and cartridges for inkjet printers.', specTemplate: supplySpecs },
  { name: 'Printer Accessories', group: 'accessories', image: 'acc-feeder-b', description: 'Paper feeders, stands and finishing supplies.', specTemplate: ['Compatible with', 'Material', 'Dimensions'] },
  { name: 'Spare Parts', group: 'accessories', image: 'part-drum-b', description: 'Drums, fusers and rollers to keep machines running.', specTemplate: ['Compatible with', 'Part type', 'Expected life'] },
  { name: 'Used and Refurbished Machines', group: 'photocopiers', image: 'ref-ricoh-b', description: 'Inspected, serviced and tested machines for less.', specTemplate: copierSpecs },
];

const plain = 'Plain, recycled, letterhead, envelopes, labels';
const copier = (ppm, res, connectivity, capacity, duty, color, paper = `${plain}, heavy stock`) => [ppm, res, 'A3, A4, A5', 'Automatic', connectivity, capacity, duty, color, paper];
const net = 'Ethernet, USB, Wi-Fi (optional)';

export const products = [
  { image: 'ir2630', name: 'Canon imageRUNNER 2630i', brand: 'Canon', category: 'Photocopier Machines', sku: 'CPR-CAN-2630I', model: 'iR 2630i', price: 485000, discount: 449000, stock: 8, featured: true, warranty: '1 year or 100,000 pages, whichever comes first',
    short: 'A dependable A3 monochrome copier for teams that print every day.', text: 'The imageRUNNER 2630i brings copying, network printing and color scanning into one compact A3 machine. A large touch screen keeps everyday jobs to a few taps, and scans go straight to email or a shared folder.\n\nIt suits offices of 5 to 20 people that print mostly text and need A3 from time to time.',
    specs: copier('30 ppm (A4)', '1200 x 1200 dpi', net, '1,200 sheets standard', 'Up to 75,000 pages', 'Monochrome') },
  { image: 'im3000', name: 'Ricoh IM 3000 A3 Copier', brand: 'Ricoh', category: 'Photocopier Machines', sku: 'CPR-RIC-IM3000', model: 'IM 3000', price: 525000, stock: 5, featured: true, warranty: '1 year on-site service',
    short: 'Monochrome A3 system with a tablet-style 10 inch panel.', text: 'The IM 3000 is built for steady departmental work. Its smart operation panel works like a tablet, so staff can copy an ID card or scan to a folder without training.\n\nAdd paper drawers or a finisher as the workload grows.',
    specs: copier('30 ppm (A4)', '1200 x 1200 dpi', net, '1,200 sheets standard', 'Up to 100,000 pages', 'Monochrome') },
  { image: 'c300i', name: 'Konica Minolta bizhub C300i', brand: 'Konica Minolta', category: 'Photocopier Machines', sku: 'CPR-KM-C300I', model: 'bizhub C300i', price: 895000, discount: 839000, stock: 4, featured: true, warranty: '1 year or 150,000 pages, whichever comes first',
    short: 'Full color A3 multifunction system for marketing and design-heavy offices.', text: 'Presentations, brochures and reports come out with consistent color on the bizhub C300i. The document feeder scans both sides at once, which clears long paper files quickly.\n\nSecure print release keeps confidential pages in the machine until their owner arrives.',
    specs: copier('30 ppm color and mono (A4)', '1800 x 600 dpi equivalent', net, '1,150 sheets standard', 'Up to 150,000 pages', 'Color') },
  { image: 'taskalfa', name: 'Kyocera TASKalfa 4054ci with Finisher', brand: 'Kyocera', category: 'Photocopier Machines', sku: 'CPR-KYO-4054CI', model: 'TASKalfa 4054ci', price: 1450000, stock: 2, warranty: '1 year on-site service', 
    short: 'High-volume color system with stapling and stacking.', text: 'A production-minded color copier with long-life components that keep the cost per page low. The attached finisher staples and offsets sets, so handouts and tender documents come out ready to use.',
    specs: copier('40 ppm (A4)', '1200 x 1200 dpi', net, '1,150 sheets, expandable', 'Up to 200,000 pages', 'Color') },
  { image: 'bpseries', name: 'Sharp BP-50M36 with Large Capacity Tray', brand: 'Sharp', category: 'Photocopier Machines', sku: 'CPR-SHA-50M36', model: 'BP-50M36', price: 690000, stock: 3, warranty: '1 year or 120,000 pages, whichever comes first',
    short: 'Monochrome A3 copier for long, uninterrupted runs.', text: 'With the large capacity tray fitted, the BP-50M36 runs exam papers, forms and reports for hours between refills. Motion-sensing wake-up means it is ready as someone walks up to it.',
    specs: copier('36 ppm (A4)', '1200 x 1200 dpi', net, '1,200 sheets plus side tray', 'Up to 150,000 pages', 'Monochrome') },
  { image: 'altalink', name: 'Xerox AltaLink C8145', brand: 'Xerox', category: 'Photocopier Machines', sku: 'CPR-XER-C8145', model: 'AltaLink C8145', price: 1680000, discount: 1575000, stock: 1, warranty: '1 year on-site service',
    short: 'Enterprise color system with strong security controls.', text: 'The AltaLink C8145 is made for larger workgroups that need fast color, detailed access control and app-based workflows from the panel.',
    specs: copier('45 ppm (A4)', '1200 x 2400 dpi', 'Ethernet, USB, Wi-Fi (optional), NFC', '2,180 sheets standard', 'Up to 200,000 pages', 'Color') },

  { image: 'mfp-hp', name: 'HP LaserJet Pro MFP 4103fdw', brand: 'HP', category: 'Multifunction Printers', sku: 'MFP-HP-4103FDW', model: 'MFP 4103fdw', price: 148000, discount: 136500, stock: 14, featured: true, warranty: '1 year limited',
    short: 'Print, copy, scan and fax at up to 40 pages a minute.', text: 'A fast desktop all-in-one for small teams. Two-sided scanning in a single pass and automatic duplex printing save paper and time, and dual-band Wi-Fi reconnects itself when the network drops.',
    specs: ['Up to 40 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, B5', 'Automatic', 'Wi-Fi, Ethernet, USB', '350 sheets', 'Up to 80,000 pages', 'Monochrome', plain] },
  { image: 'mfp-brother', name: 'Brother MFC-L6900DW with Second Tray', brand: 'Brother', category: 'Multifunction Printers', sku: 'MFP-BRO-L6900', model: 'MFC-L6900DW', price: 215000, stock: 6, warranty: '1 year limited',
    short: 'Workhorse mono all-in-one with extra paper capacity.', text: 'Made for busy counters and accounts departments. The second tray keeps letterhead and plain paper loaded side by side, and high-yield toner cuts the number of cartridge changes.',
    specs: ['Up to 50 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, A6', 'Automatic', 'Wi-Fi, Ethernet, USB, NFC', '1,090 sheets with second tray', 'Up to 150,000 pages', 'Monochrome', plain] },
  { image: 'mfp-color', name: 'Canon i-SENSYS MF754Cdw', brand: 'Canon', category: 'Multifunction Printers', sku: 'MFP-CAN-754CDW', model: 'MF754Cdw', price: 189000, stock: 9, warranty: '1 year limited',
    short: 'Compact color laser all-in-one for professional documents.', text: 'Color proposals and invoices without outsourcing them. The touch screen can be set up with one-touch shortcuts for the jobs your office repeats most.',
    specs: ['Up to 33 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, B5', 'Automatic', 'Wi-Fi, Ethernet, USB', '300 sheets', 'Up to 50,000 pages', 'Color', plain] },

  { image: 'laser-hp', name: 'HP LaserJet Pro 4003dn', brand: 'HP', category: 'Laser Printers', sku: 'LSR-HP-4003DN', model: '4003dn', price: 78500, discount: 72900, stock: 22, featured: true, warranty: '1 year limited',
    short: 'Quick, wired laser printer for shared office use.', text: 'A simple, fast monochrome printer that works on the office network from the moment it is plugged in. First pages arrive in seconds and duplex printing is on by default.',
    specs: ['Up to 40 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, B5', 'Automatic', 'Ethernet, USB', '350 sheets', 'Monochrome'] },
  { image: 'laser-brother', name: 'Brother HL-L2350DW Wireless Laser', brand: 'Brother', category: 'Laser Printers', sku: 'LSR-BRO-2350DW', model: 'HL-L2350DW', price: 46500, stock: 30, warranty: '1 year limited',
    short: 'Small-footprint wireless printer for desks and home offices.', text: 'Fits on a shelf, prints both sides automatically and connects over Wi-Fi. A sensible choice for clinics, shops and home offices.',
    specs: ['Up to 30 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, A6', 'Automatic', 'Wi-Fi, USB', '250 sheets', 'Monochrome'] },
  { image: 'laser-kyocera', name: 'Kyocera ECOSYS P3145dn', brand: 'Kyocera', category: 'Laser Printers', sku: 'LSR-KYO-3145DN', model: 'ECOSYS P3145dn', price: 118000, stock: 7, warranty: '2 years limited',
    short: 'Long-life laser printer with very low running costs.', text: 'ECOSYS printers replace only toner in normal use because the drum is designed to last. That keeps waste and running costs down in high-volume offices.',
    specs: ['Up to 45 ppm (A4)', '1200 x 1200 dpi', 'A4, A5, A6', 'Automatic', 'Ethernet, USB', '600 sheets', 'Monochrome'] },

  { image: 'ink-epson', name: 'Epson EcoTank L3250', brand: 'Epson', category: 'Inkjet Printers', sku: 'INK-EPS-L3250', model: 'L3250', price: 52500, discount: 48900, stock: 26, featured: true, warranty: '1 year limited',
    short: 'Refillable ink tanks and Wi-Fi printing from your phone.', text: 'Fill the tanks from bottles instead of buying cartridges. One set of bottles prints thousands of pages, which makes color printing affordable for homes, schools and small shops.',
    specs: ['10 ipm mono, 5 ipm color', '5760 x 1440 dpi', 'A4, A5, photo sizes', 'Manual', 'Wi-Fi, USB', '100 sheets', 'Color'] },
  { image: 'ink-canon', name: 'Canon PIXMA G3420', brand: 'Canon', category: 'Inkjet Printers', sku: 'INK-CAN-G3420', model: 'G3420', price: 47900, stock: 18, warranty: '1 year limited',
    short: 'Wireless ink tank all-in-one for everyday color.', text: 'Print, copy and scan with large refillable tanks. The hybrid ink system uses pigment black for crisp text and dye colors for photos.',
    specs: ['9.1 ipm mono, 5 ipm color', '4800 x 1200 dpi', 'A4, A5, photo sizes', 'Manual', 'Wi-Fi, USB', '100 sheets', 'Color'] },
  { image: 'ink-hp', name: 'HP Smart Tank 580', brand: 'HP', category: 'Inkjet Printers', sku: 'INK-HP-ST580', model: 'Smart Tank 580', price: 49900, stock: 0, warranty: '1 year limited',
    short: 'Easy-fill ink tank printer with a simple phone app.', text: 'Spill-free bottles and guided setup from the HP app make this a good first printer for a small business.',
    specs: ['12 ipm mono, 5 ipm color', '4800 x 1200 dpi', 'A4, A5, photo sizes', 'Manual', 'Wi-Fi, USB, Bluetooth', '100 sheets', 'Color'] },

  { image: 'scan-fi', name: 'Fujitsu fi-7160 Document Scanner', brand: 'Fujitsu', category: 'Scanners', sku: 'SCN-FUJ-7160', model: 'fi-7160', price: 235000, stock: 5, featured: true, warranty: '1 year limited',
    short: 'Duplex scanning at 60 pages a minute for records and back offices.', text: 'Load a mixed stack of invoices, forms and cards and let it run. Ultrasonic sensors stop double feeds, so whole files can be digitised without checking every sheet.',
    specs: ['60 ppm / 120 ipm (A4, 300 dpi)', '600 dpi', '80 sheets, duplex', 'Up to A4, longer in single feed', 'USB 3.0'] },
  { image: 'scan-ds', name: 'Epson WorkForce DS-530 II', brand: 'Epson', category: 'Scanners', sku: 'SCN-EPS-DS530', model: 'DS-530 II', price: 128000, stock: 8, warranty: '1 year limited',
    short: 'Compact duplex scanner for front desks and accounts.', text: 'A quiet sheet-fed scanner that takes business cards, ID cards and A4 pages in the same stack and saves searchable PDFs.',
    specs: ['35 ppm / 70 ipm (A4, 300 dpi)', '600 dpi', '50 sheets, duplex', 'Up to A4', 'USB 3.0'] },
  { image: 'scan-lide', name: 'Canon CanoScan LiDE 300', brand: 'Canon', category: 'Scanners', sku: 'SCN-CAN-LIDE300', model: 'LiDE 300', price: 21500, discount: 19800, stock: 16, warranty: '1 year limited',
    short: 'Slim USB flatbed for occasional scanning.', text: 'Powered through a single USB cable and thin enough to store upright. Four buttons scan to PDF, copy or email.',
    specs: ['About 10 seconds per page (A4, 300 dpi)', '2400 x 2400 dpi', 'None (flatbed)', 'A4', 'USB 2.0'] },

  { image: 'toner-hp', name: 'HP 151A Black Toner Cartridge', brand: 'HP', category: 'Toner Cartridges', sku: 'TNR-HP-151A', model: 'W1510A', price: 32500, stock: 40, warranty: 'Manufacturer warranty against defects',
    short: 'Original toner for LaserJet Pro 4003 and 4103 series.', text: 'Original HP toner for sharp text from the first page to the last.', specs: ['Black', 'About 3,050 pages', 'LaserJet Pro 4003, MFP 4103', 'Original'] },
  { image: 'toner-brother', name: 'Brother TN-2410 Black Toner', brand: 'Brother', category: 'Toner Cartridges', sku: 'TNR-BRO-2410', model: 'TN-2410', price: 14500, discount: 12900, stock: 55, warranty: 'Manufacturer warranty against defects',
    short: 'Standard-yield toner for compact Brother laser printers.', text: 'Original Brother toner matched to the printer for clean prints and no leaks.', specs: ['Black', 'About 1,200 pages', 'HL-L2350DW and related models', 'Original'] },
  { image: 'toner-cmyk', name: 'Konica Minolta TN-328 Toner Set (CMYK)', brand: 'Konica Minolta', category: 'Toner Cartridges', sku: 'TNR-KM-328SET', model: 'TN-328', price: 118000, stock: 4, warranty: 'Manufacturer warranty against defects',
    short: 'Complete four-color toner set for bizhub color copiers.', text: 'One black, cyan, magenta and yellow bottle for the bizhub C250i to C360i range.', specs: ['Black, cyan, magenta, yellow', 'About 28,000 pages per bottle', 'bizhub C250i, C300i, C360i', 'Original'] },
  { image: 'ink-bottles', name: 'Epson 003 Ink Bottle Set (4 Colors)', brand: 'Epson', category: 'Ink Cartridges', sku: 'CRT-EPS-003SET', model: '003', price: 7900, stock: 80, warranty: 'Manufacturer warranty against defects',
    short: 'Refill set for EcoTank L3000 and L5000 series.', text: 'One 65 ml bottle each of black, cyan, magenta and yellow.', specs: ['Black, cyan, magenta, yellow', 'About 4,500 pages black, 7,500 color', 'EcoTank L3110, L3250, L5290', 'Original, 65 ml each'] },
  { image: 'ink-carts', name: 'Canon PGI-580 / CLI-581 Multipack', brand: 'Canon', category: 'Ink Cartridges', sku: 'CRT-CAN-580SET', model: 'PGI-580 / CLI-581', price: 16500, discount: 14900, stock: 24, warranty: 'Manufacturer warranty against defects',
    short: 'Four-cartridge pack for PIXMA TS and TR printers.', text: 'Separate cartridges, so you replace only the color that has run out.', specs: ['Black, cyan, magenta, yellow', 'About 200 pages black', 'PIXMA TR7550, TS6150, TS8150', 'Original'] },

  { image: 'acc-feeder', name: 'Canon Two-Cassette Paper Feeding Unit', brand: 'Canon', category: 'Printer Accessories', sku: 'ACC-CAN-CFU2', model: 'Cassette Feeding Unit', price: 96000, stock: 6, warranty: '1 year limited',
    short: 'Adds two paper drawers under an A3 copier.', text: 'Keep A3, A4 and letterhead loaded at the same time. The unit sits under the copier on lockable casters.', specs: ['imageRUNNER 2600 series', 'Steel frame, ABS drawers', '59 x 62 x 29 cm'] },
  { image: 'acc-stand', name: 'Kyocera Printer Cabinet with Casters', brand: 'Kyocera', category: 'Printer Accessories', sku: 'ACC-KYO-CB', model: 'CB-Series', price: 38500, stock: 11, warranty: '1 year limited',
    short: 'Rolling cabinet with two shelves for paper and toner.', text: 'Raises a desktop printer to a comfortable height and keeps paper within reach.', specs: ['ECOSYS desktop printers', 'Powder-coated steel', '46 x 44 x 53 cm'] },
  { image: 'acc-staples', name: 'Ricoh Finisher Staple Cartridges (3 Pack)', brand: 'Ricoh', category: 'Printer Accessories', sku: 'ACC-RIC-STAPLE', model: 'Type T', price: 11500, stock: 3, warranty: 'Manufacturer warranty against defects',
    short: '15,000 staples for Ricoh booklet and stapling finishers.', text: 'Three refills of 5,000 staples each.', specs: ['Ricoh SR-series finishers', 'Steel staples', '3 x 5,000 staples'] },

  { image: 'part-drum', name: 'Ricoh IM Series Drum Unit', brand: 'Ricoh', category: 'Spare Parts', sku: 'PRT-RIC-DRUM', model: 'IM 2500-3500 PCU', price: 42500, stock: 9, warranty: '6 months',
    short: 'Photoconductor unit for IM 2500 to IM 3500 copiers.', text: 'Replaces a worn drum that causes lines, grey backgrounds or faded copies. We recommend fitting by a technician.', specs: ['Ricoh IM 2500, IM 3000, IM 3500', 'Photoconductor unit', 'About 160,000 pages'] },
  { image: 'part-fuser', name: 'Canon Fixing Assembly 220V', brand: 'Canon', category: 'Spare Parts', sku: 'PRT-CAN-FUSER', model: 'iR 2600 Fixing Unit', price: 58000, stock: 4, warranty: '6 months',
    short: 'Complete fuser unit for imageRUNNER 2600 series.', text: 'A complete replacement for fusers that crease paper or leave toner unfixed. Fitting by a technician is required.', specs: ['imageRUNNER 2625i, 2630i, 2645i', 'Fuser, 220-240 V', 'About 150,000 pages'] },
  { image: 'part-rollers', name: 'Xerox Paper Feed Roller Kit', brand: 'Xerox', category: 'Spare Parts', sku: 'PRT-XER-ROLL', model: 'Feed Roller Kit', price: 8900, stock: 27, warranty: '3 months',
    short: 'Feed, nudger and separation rollers for one tray.', text: 'Fixes most repeated paper jams and misfeeds. One kit serves one tray.', specs: ['AltaLink C8100, B8100 series', 'Feed rollers, set of 3', 'About 300,000 sheets'] },

  { image: 'ref-ricoh', name: 'Ricoh MP 3055 (Refurbished)', brand: 'Ricoh', category: 'Used and Refurbished Machines', sku: 'REF-RIC-3055', model: 'MP 3055', price: 245000, discount: 219000, stock: 6, featured: true, condition: 'refurbished', warranty: '6 months parts and service',
    short: 'Serviced A3 copier with new drum and feed rollers.', text: 'Fully cleaned, with worn parts replaced and 500 test pages printed before dispatch. A practical way to get an A3 departmental copier at about half the price of a new one.',
    specs: copier('30 ppm (A4)', '1200 x 1200 dpi', net, '1,200 sheets', 'Up to 75,000 pages', 'Monochrome') },
  { image: 'ref-canon', name: 'Canon imageRUNNER ADVANCE 4235 (Used)', brand: 'Canon', category: 'Used and Refurbished Machines', sku: 'USD-CAN-4235', model: 'iR-ADV 4235', price: 165000, stock: 3, condition: 'used', warranty: '3 months service',
    short: 'Inspected used copier for tight budgets.', text: 'A used machine in working order with light cosmetic marks. The page counter reading and a test print are shared before delivery.',
    specs: copier('35 ppm (A4)', '1200 x 1200 dpi', net, '1,200 sheets', 'Up to 100,000 pages', 'Monochrome') },
];

export const banners = [
  { placement: 'hero', image: 'hero', subtitle: 'Sales, supplies and service', title: 'Power Your Business with Smarter Printing Solutions', description: 'Discover reliable photocopier machines, professional printing equipment, and office essentials at competitive prices.', buttonText: 'Shop Now', buttonLink: '/shop', secondaryButtonText: 'Explore Products', secondaryButtonLink: '/shop?group=photocopiers' },
  { placement: 'promo', image: 'promo-copiers', subtitle: 'New machines', title: 'Upgrade Your Office Printing', description: 'Explore our latest photocopier machines.', buttonText: 'View photocopiers', buttonLink: '/shop?category=photocopier-machines' },
  { placement: 'promo', image: 'promo-printers', subtitle: 'Limited offers', title: 'Special Deals on Professional Printers', description: 'Find the right printing solution for your business.', buttonText: 'See the deals', buttonLink: '/shop?group=printers&onSale=true' },
  { placement: 'promo', image: 'promo-supplies', subtitle: 'Everything in one place', title: 'Complete Office Printing Solutions', description: 'Machines, toner, cartridges, accessories, and more.', buttonText: 'Shop supplies', buttonLink: '/shop?group=supplies' },
];

export const settings = {
  storeName: 'CopyTech', tagline: 'Office printing, properly supplied',
  contactEmail: 'sales@copytech.example', phone: '+92 000 0000000', whatsapp: '', address: '', businessHours: 'Monday to Saturday, 9:00 to 18:00',
  footerText: 'Photocopiers, printers, supplies and parts for offices of every size.',
  aboutText: 'We supply photocopier machines, printers, scanners and the toner and parts that keep them working.\n\nOur job is to match each office with a machine that suits its workload, whether that is a compact printer for a front desk or a color system for a whole department. We sell new machines alongside refurbished ones that have been inspected, serviced and tested.\n\nIf you are not sure what you need, ask us for a quotation. Tell us how many people print and roughly how many pages a month, and we will suggest a machine and its running costs.',
  currency: 'PKR', shippingFlatRate: 1500, freeShippingThreshold: 100000,
  bankDetails: 'Set your bank name, account title and account number in the admin settings.',
  policies: {
    shipping: 'Orders are confirmed by phone or email before dispatch.\n\nSmall items such as toner and printers are sent by courier. Photocopiers are delivered by our own team, placed where you need them and switched on.\n\nThe delivery charge is shown in the cart before you order.',
    returns: 'Tell us within 7 days of delivery if a product is faulty or not what you ordered, and we will arrange a repair, replacement or refund.\n\nToner, ink and spare parts can be returned only when unopened, unless they are faulty.',
    warranty: 'Each product page states its warranty. Keep your order number: it is all we need to look up your purchase.\n\nWarranty covers manufacturing faults. It does not cover consumables, misuse or damage from unsuitable supplies.',
    privacy: 'We use your name, contact details and address to process orders and answer your questions. Passwords are stored only in hashed form.\n\nWe use cookies that are required for signing in and keeping your session secure. We do not sell customer data.',
    terms: 'Prices and availability can change until an order is confirmed. If we cannot supply an item, we will contact you and refund any payment.\n\nReview this text with a legal adviser before launching your store.',
  },
};
