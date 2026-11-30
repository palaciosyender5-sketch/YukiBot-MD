import fs from 'fs'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export default {
  command: ['sa', 'stickeraudio'],
  category: 'stickers',
  run: async (client, m, { usedPrefix, command }) => {
    // 1. Verifica si el usuario respondió a un video o envió uno con el comando
    const q = m.quoted ? m.quoted : m
    const mime = (q.msg || q).mimetype || ''

    if (!/video/.test(mime)) {
      return m.reply(`⚠️ Responde a un *video con audio* usando el comando *${usedPrefix + command}*`)
    }

    // 2. Evita videos muy largos que saturen el bot
    if ((q.msg || q).seconds > 15) {
      return m.reply('⚠️ El video debe durar máximo 15 segundos.')
    }

    try {
      await m.reply('⏳ Creando sticker con audio, espera un momento...')

      // 3. Descarga el video temporalmente
      const media = await q.download()
      const id = Date.now()
      const videoPath = `./tmp_${id}.mp4`
      const audioPath = `./tmp_${id}.mp3`

      fs.writeFileSync(videoPath, media)

      // 4. Extrae el audio del video usando FFmpeg
      await execAsync(`ffmpeg -i ${videoPath} -vn -acodec libmp3lame -q:a 2 ${audioPath}`)

      // 5. Envía primero el video convertido en sticker animado
      // (Si tu bot usa otra función en sticker.js como sendVideoAsSticker, avísame para ajustarla)
      await client.sendVideoAsSticker(m.chat, videoPath, m, {
        packname: 'YukiBot-MD',
        author: 'Sticker Audio'
      })

      // 6. Envía inmediatamente el audio extraído
      await client.sendMessage(m.chat, {
        audio: fs.readFileSync(audioPath),
        mimetype: 'audio/mpeg',
        ptt: true // Pon 'false' si prefieres que se envíe como archivo de audio normal y no nota de voz
      }, { quoted: m })

      // 7. Limpia los archivos temporales del servidor
      fs.unlinkSync(videoPath)
      fs.unlinkSync(audioPath)

    } catch (e) {
      console.error(e)
      await m.reply('❌ Ocurrió un error al procesar el video. Asegúrate de que FFmpeg esté instalado.')
    }
  }
}
