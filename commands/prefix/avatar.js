const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "avatar",
  aliases: ["pfp"],
  description: "Muestra el avatar de un usuario.",
  guildOnly: false,
  async execute(ctx) {
    let user = ctx.user;
    if (ctx.guild && ctx.args && ctx.args.length) {
      const member = pickMember(ctx.message, ctx.args);
      if (member) user = member.user;
    }
    const url = user.displayAvatarURL({ size: 1024 });
    return ctx.reply(url);
  },
};
