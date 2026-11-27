
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const TYPES = {
  support: {
    name: "Contacter le support",
    emoji: "🎧",
    prefix: "support",
    category: process.env.CATEGORY_SUPPORT,
    description: "Ce ticket sert à contacter notre équipe support pour poser une question, demander de l'aide ou résoudre un problème."
  },

  bug: {
    name: "Signaler un bug",
    emoji: "🐛",
    prefix: "bug",
    category: process.env.CATEGORY_BUG,
    description: "Ce ticket sert à signaler un bug, une erreur ou un dysfonctionnement rencontré sur nos services. Merci de fournir des détails et des captures d'écran si possible."
  },

  email: {
    name: "Valider mon mail",
    emoji: "📧",
    prefix: "validation-mail",
    category: process.env.CATEGORY_EMAIL,
    description: "Ce ticket sert à obtenir de l'aide pour valider votre adresse e-mail, notamment si vous ne recevez pas votre mail de confirmation."
  },

  idea: {
    name: "Suggestion et idée",
    emoji: "💡",
    prefix: "suggestion",
    category: process.env.CATEGORY_IDEA,
    description: "Ce ticket sert à proposer une idée, une amélioration ou une nouvelle fonctionnalité pour Eurolink."
  }
};

client.once("ready", () => {
  console.log(`✅ ${client.user.tag} est connecté !`);
  client.user.setActivity("Eurolink Support");
});

// PANEL DE TICKETS
client.on("messageCreate", async message => {
  if (message.author.bot) return;

  if (message.content === "!panel") {

    if (!message.member.permissions.has(
      PermissionsBitField.Flags.ManageGuild
    )) {
      return message.reply("❌ Tu n'as pas la permission.");
    }

    const embed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle("🎫 EUROLINK | CENTRE DE SUPPORT")
      .setDescription(
        "Bienvenue sur le support **Eurolink** !\n\n" +
        "Choisissez ci-dessous le type de ticket correspondant à votre demande.\n\n" +
        "🎧 **Contacter le support**\n" +
        "Pour obtenir de l'aide ou poser une question.\n\n" +
        "🐛 **Signaler un bug**\n" +
        "Pour signaler une erreur ou un problème technique.\n\n" +
        "📧 **Valider mon mail**\n" +
        "Pour obtenir de l'aide concernant votre validation e-mail.\n\n" +
        "💡 **Suggestion et idée**\n" +
        "Pour proposer une amélioration ou une nouvelle fonctionnalité.\n\n" +
        "━━━━━━━━━━━━━━━━━━━━\n" +
        "Merci de sélectionner la catégorie adaptée."
      )
      .setFooter({
        text: "EUROLINK TICKET • Support officiel"
      })
      .setTimestamp();

    const menu = new StringSelectMenuBuilder()
      .setCustomId("ticket_create")
      .setPlaceholder("🎫 Choisir une catégorie...")
      .addOptions(
        Object.entries(TYPES).map(([key, type]) => ({
          label: type.name,
          description: type.description.slice(0, 100),
          value: key,
          emoji: type.emoji
        }))
      );

    const row = new ActionRowBuilder().addComponents(menu);

    await message.channel.send({
      embeds: [embed],
      components: [row]
    });
  }
});

// INTERACTIONS
client.on("interactionCreate", async interaction => {

  // CRÉATION TICKET
  if (
    interaction.isStringSelectMenu() &&
    interaction.customId === "ticket_create"
  ) {

    const type = TYPES[interaction.values[0]];

    if (!type) return;

    const existing = interaction.guild.channels.cache.find(
      channel =>
        channel.type === ChannelType.GuildText &&
        channel.topic?.includes(`ticket-owner:${interaction.user.id}`)
    );

    if (existing) {
      return interaction.reply({
        content: `❌ Tu possèdes déjà un ticket : ${existing}`,
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    try {

      const permissions = [
        {
          id: interaction.guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory,
            PermissionsBitField.Flags.AttachFiles
          ]
        },
        {
          id: client.user.id,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ManageChannels,
            PermissionsBitField.Flags.ReadMessageHistory
          ]
        }
      ];

      if (process.env.STAFF_ROLE_ID) {
        permissions.push({
          id: process.env.STAFF_ROLE_ID,
          allow: [
            PermissionsBitField.Flags.ViewChannel,
            PermissionsBitField.Flags.SendMessages,
            PermissionsBitField.Flags.ReadMessageHistory,
            PermissionsBitField.Flags.AttachFiles
          ]
        });
      }

      const channel = await interaction.guild.channels.create({
        name: `${type.prefix}-${interaction.user.username}`
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .slice(0, 90),

        type: ChannelType.GuildText,

        parent: type.category || undefined,

        topic: `ticket-owner:${interaction.user.id};type:${interaction.values[0]}`,

        permissionOverwrites: permissions
      });

      const embed = new EmbedBuilder()
        .setColor("#5865F2")
        .setTitle(`${type.emoji} ${type.name}`)
        .setDescription(
          `Bonjour ${interaction.user} !\n\n` +
          `**À quoi sert ce ticket ?**\n${type.description}\n\n` +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "Merci de détailler votre demande afin que notre équipe puisse vous aider.\n\n" +
          "Un membre du staff vous répondra dès que possible."
        )
        .setFooter({
          text: "EUROLINK TICKET"
        })
        .setTimestamp();

      const close = new ButtonBuilder()
        .setCustomId("ticket_close")
        .setLabel("Fermer le ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      const row = new ActionRowBuilder().addComponents(close);

      await channel.send({
        content: `${interaction.user} ${process.env.STAFF_ROLE_ID ? `<@&${process.env.STAFF_ROLE_ID}>` : ""}`,
        embeds: [embed],
        components: [row]
      });

      await interaction.editReply({
        content: `✅ Ton ticket a été créé : ${channel}`
      });

    } catch (error) {
      console.error(error);

      await interaction.editReply({
        content: "❌ Une erreur est survenue pendant la création du ticket."
      });
    }
  }

  // FERMETURE TICKET
  if (
    interaction.isButton() &&
    interaction.customId === "ticket_close"
  ) {

    const channel = interaction.channel;

    const ownerId = channel.topic?.match(
      /ticket-owner:(\d+)/
    )?.[1];

    if (!ownerId) {
      return interaction.reply({
        content: "❌ Ce salon n'est pas un ticket valide.",
        ephemeral: true
      });
    }

    const isOwner = interaction.user.id === ownerId;

    const isStaff =
      interaction.member.roles?.cache?.has(
        process.env.STAFF_ROLE_ID
      ) ||
      interaction.memberPermissions?.has(
        PermissionsBitField.Flags.ManageChannels
      );

    if (!isOwner && !isStaff) {
      return interaction.reply({
        content: "❌ Tu n'as pas l'autorisation de fermer ce ticket.",
        ephemeral: true
      });
    }

    await interaction.deferReply();

    try {

      await channel.permissionOverwrites.edit(ownerId, {
        SendMessages: false
      });

      await channel.setName(
        `ferme-${channel.name}`.slice(0, 100)
      );

      const embed = new EmbedBuilder()
        .setColor("#ED4245")
        .setTitle("🔒 Ticket fermé")
        .setDescription(
          `Ce ticket a été fermé par ${interaction.user}.\n\n` +
          "L'historique est conservé pour le staff."
        )
        .setTimestamp();

      await interaction.editReply({
        embeds: [embed]
      });

    } catch (error) {
      console.error(error);

      await interaction.editReply({
        content: "❌ Impossible de fermer ce ticket."
      });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
