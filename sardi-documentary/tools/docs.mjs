// Writes voiceover-script.md (for recording) and youtube-description.md (chapters + sources) from the timeline.
import { readFileSync, writeFileSync } from 'fs';
const T = JSON.parse(readFileSync('src/timeline.json', 'utf8'));
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const names = { open: 'शुरुआत', outro: 'जवाब' };
let md = `# Voiceover script: आख़िर 20 साल पहले इतनी सर्दी क्यों पड़ती थी?\n\nVideo में अभी AI voice है (Kokoro TTS, hindi voice hm_omega, जो आपके GPS video में थी)। अपनी आवाज़ लगानी हो तो ये script पढ़कर भेजिए। हर line के आगे लिखा time वो है जहाँ video में वो line आती है।\nRecording: एक ही file में पूरी script, या हर chapter की अलग file (WAV/MP3)। आराम से, documentary अंदाज़ में पढ़िए; video को आपकी recording के हिसाब से re-time कर दिया जाएगा (जैसे GPS story v2 में किया था)।\n\n`;
for (const c of T.chapters) {
  md += `## ${mm(c.start)} · ${c.card ? c.card.join(': ') : names[c.id]}\n\n`;
  c.lines.forEach(l => (md += `**[${mm(l.a)}]** ${l.text}\n\n`));
}
writeFileSync('voiceover-script.md', md);
let yt = `आख़िर 20 साल पहले इतनी सर्दी क्यों पड़ती थी? क्या ये सिर्फ़ यादें हैं, या सच में हमारी सर्दियाँ बदल गई हैं? इस documentary में IMD, Ministry of Earth Sciences, Copernicus और NASA के data से जवाब ढूँढते हैं।\n\nChapters\n`;
for (const c of T.chapters) yt += `${mm(c.start)} ${c.card ? c.card.join(': ') : names[c.id]}\n`;
yt += `\nEnd screen: आख़िरी 14 सेकंड (${mm(T.endScreen)} से) में दो video slots और एक Subscribe circle बने हैं; YouTube Studio → End screen में वहीं elements लगाइए।\n`;
yt += `\nSources
• MoES (2020), Assessment of Climate Change over the Indian Region: https://pib.gov.in/PressReleasePage.aspx?PRID=1706938
• IMD Annual Climate Summary 2024: https://mausam.imd.gov.in/Forecast/marquee_data/Annual%20climate%20summary%202024_e%20book%20-%20final_compressed.pdf
• IMD Monthly Climate Summary, February 2025: https://imdpune.gov.in/cmpg/Product/Monthly_Climate_Summary/Monthly_Clim_Summary_2_2025.pdf
• Copernicus Global Climate Highlights 2024: https://climate.copernicus.eu/global-climate-highlights-2024
• WMO: 2024 warmest year on record (~1.55°C): https://wmo.int/node/25623
• Pandey et al. (2012), Delhi night-time heat island from MODIS, Nov–Dec 2007–2010, Science of the Total Environment: https://www.pubmed.gov/22154211/
• CSE on night warming in Delhi: https://www.downtoearth.org.in/environment/record-night-warming-in-delhi-worsening-heat-stress-here-are-some-policy-suggestions
• Western disturbances and Himalayan snow: https://dialogue.earth/en/climate/scientists-say-worse-to-come-as-himalayan-snow-ceases/
• IMD Met Monograph, cold waves (La Niña years): https://mausam.imd.gov.in/responsive/pdf_viewer_css/met2/Chapter%206/Chapter%206.pdf
• IMD, cold wave trends 1971–2020: https://mausam.imd.gov.in/responsive/pdf_viewer_css/met2/Chapter%203/Chapter%203.pdf
• Cold wave trends 1951–2021 (subdivisions): https://dl.bhu.ac.in/bhuir/entities/article/c92fa62d-3392-44d5-b566-fc186ad48a93
• NASA Earth Observatory, fog over the Indo-Gangetic Plain: https://science.nasa.gov/earth/earth-observatory/fog-blankets-the-indo-gangetic-plain-152337
• Delhi, January 2024 cold days: https://www.businesstoday.in/india/story/delhi-freezes-at-38-degree-celsius-lowest-minimum-temperature-in-5-years-imd-412957-2024-01-12
• Delhi 8 January 2006 (0.2°C): https://www.outlookindia.com/national/close-to-freezing-point-mercury-in-delhi-plunges-to-1-4-degrees-celsius-news-254226
`;
writeFileSync('youtube-description.md', yt);
console.log('wrote voiceover-script.md, youtube-description.md');
