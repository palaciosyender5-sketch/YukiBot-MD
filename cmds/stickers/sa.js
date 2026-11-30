import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export default {
  command: ['sa', 's2', 'stickeraudio'],
  category: 'stickers',
  description: 'Convierte un video de hasta 10 segundos en video-sticker cuadrado con sonido.',
  run: async ({ msg, sock, usedPrefix, command }) => {
    const quoted = msg.quoted || msg;
    const mime = (quoted.msg || quoted).mimetype || '';

    if (!/video/.test(mime)) {
      return sock.reply(msg.chat, `⚠️ Responde o envía un *video de hasta 60 segundos* usando *${usedPrefix + command}*`, msg);
    }

    const seconds = (quoted.msg || quoted).seconds || 0;
    if (seconds > 60) {
      return sock.reply(msg.chat, '⚠️ El video debe durar máximo 60 segundos.', msg);
    }

    const id = Date.now();
    const inputPath = `./tmp/in_${id}.mp4`;
    const outputPath = `./tmp/out_${id}.mp4`;

    try {
      await sock.reply(msg.chat, '⏳ Procesando video con sonido...', msg);

      const media = await quoted.download();
      if (!fs.existsSync('./tmp')) fs.mkdirSync('./tmp');
      fs.writeFileSync(inputPath, media);

      // Convierte el video a formato cuadrado 512x512 manteniendo el sonido original unido
      await execAsync(`ffmpeg -y -i "${inputPath}" -t 10 -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:black" -c:v libx264 -preset fast -crf 26 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`);

      // Envía un ÚNICO mensaje con video y audio unidos
      await sock.sendMessage(msg.chat, {
        video: fs.readFileSync(outputPath),
        mimetype: 'video/mp4',
        ptv: false // Si cambias 'false' por 'true', se envía como nota de video redonda que se reproduce sola en bucle con sonido
      }, { quoted: msg });

      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

    } catch (e) {
      console.error(e);
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      return sock.reply(msg.chat, '❌ Ocurrió un error al procesar el video.', msg);
    }
  }
};
