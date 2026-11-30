require('dotenv').config();
const {MailtrapTransport} = require ('mailtrap');
const express = require ('express');
const nodemailer = require('nodemailer');
const { validate } = require('deep-email-validator');
const app = express();
const path = require ('path');
const PORT = process.env.PORT || 3000;

app.use(express.static('public'));
app.use (express.json());

app.get('/', (req,res)=> {
    res.sendFile(path.join(__dirname, 'public', 'contactform.html'));
});

async function verifyRecaptcha(token) {
    const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
    const recaptchaUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${recaptchaSecret}&response=${token}`;
    
    const response = await fetch(recaptchaUrl, { method: 'POST' });
    const result = await response.json();
    return result.success;
}


app.post ('/send-mail', async (req,res)=>{
    const { name, email, subject, message,'g-recaptcha-response':recaptchaToken } = req.body;

   if (!name || !email || !subject || !message || !recaptchaToken) {
    return res.status(400).json({ status: 'error', message: 'Campos obrigatórios faltando!' })
    }
    
    const isRecaptchaValid = await verifyRecaptcha(recaptchaToken);
    if (!isRecaptchaValid) {
        return res.status(400).json({
            status: 'error',
            message: 'Verificação do reCAPTCHA falhou. Por favor, tente novamente.'
        });
    }
    const validationResult = await validate(email);
    if (!validationResult.valid) {
        return res.status(400).json({
            status: 'error',
            message: 'Email não é válido. Por favor, tente novamente!',
            reason: validationResult.reason
        });
    }

const transporter = nodemailer.createTransport(
    MailtrapTransport({
        token: process.env.MAILTRAP_TOKEN,
        sandbox: true,
        sandboxId: Number(process.env.MAILTRAP_SANDBOX_ID),
    })
);

const mailOptions = {
    from: {
        address: process.env.EMAIL_FROM,
        name: "Amanita"
    },
    to: [process.env.EMAIL_TO],
    replyTo: email,
    subject: subject,
    text: `From: ${name}\nEmail: ${email}\n\n${message}`
};


transporter.sendMail(mailOptions, (error, info) => {
    if (error) {
        console.log('Erro:', error);
        return res.status(500).json({ status: 'error', message: 'Falha ao enviar email devido a erro no servidor.' });
    } else {
        console.log('Email enviado: ' + info.response);
        return res.status(200).json({
            status: 'success',
            message: 'Email enviado com sucesso'
        });
    }
});
});


const emailRegex =
/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

function isEmailValid(email) {
    if (!email || email.length>254) return false;

    if (!emailRegex.test(email)) return false;

    const parts = email.split('@');
    if (parts[0].length>64) return false;

    const domainParts = parts[1].split('.');
    if (domainParts.some(part => part.length>63)) return false;
    return true;
}



app.listen (PORT, ()=>{
    console.log (`Servidor rodando na porta ${PORT}`);
});
