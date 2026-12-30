const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "avatar",
  description: "Muestra el avatar de un usuario.",
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: false },
  ],
  async execute(ctx) {
    const user = ctx.getUserOption("usuario") || ctx.user;
    const url = user.displayAvatarURL({ size: 1024 });
    return ctx.reply(
      visuals.info(ctx, `Avatar de ${user.tag}`, "Imagen de perfil en alta resolucion.", {
        banner: false,
        image: url,
        thumbnail: url,
      })
    );
  },
};
