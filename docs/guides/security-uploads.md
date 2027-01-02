# Segurança de uploads

## Avatares e capas públicas

Avatares e capas de projeto aceitam JPG, PNG, GIF e WebP. `ImageUploads`
confere a extensão e a assinatura do conteúdo. Os serviços de armazenamento
geram os nomes. O `MvcConfig` serve apenas as extensões permitidas em
`/profile-pictures/**` e `/projects-pictures/**`, com leitura pública.
Nos perfis dev e prod, o Spring limita o arquivo a 2 MB e a requisição multipart a 3 MB.
O Nginx aceita 3 MB nas duas rotas de envio e na das fotos de exercício.

`PublicImageUrls` monta a URL gravada com o prefixo público `/api`, definido em
`file.picture-public-prefix`. As imagens ficam fora do prefixo versionado `/api/v1` e são o
único conteúdo da API publicado em `/api` fora dele. O vhost redireciona para `/api` as URLs antigas,
gravadas sem o prefixo, e o Vite encaminha os dois caminhos à API em dev.
[URLs públicas](../../apps/api/src/main/java/com/oriens/oriens_api/controller/PublicImageUrls.java) ·
[Vhost](../../ops/nginx/oriens.conf) ·
[Validação de imagens](../../apps/api/src/main/java/com/oriens/oriens_api/service/ImageUploads.java) ·
[Serviço de avatar](../../apps/api/src/main/java/com/oriens/oriens_api/service/FileStorageService.java) ·
[Serviço de capas](../../apps/api/src/main/java/com/oriens/oriens_api/service/FileStorageProjectService.java) ·
[Rotas estáticas](../../apps/api/src/main/java/com/oriens/oriens_api/security/MvcConfig.java) ·
[Perfil dev](../../apps/api/src/main/resources/application-dev.properties) ·
[Perfil prod](../../apps/api/src/main/resources/application-prod.properties)

Os nomes começam com o ID do dono: `<conta>_` no avatar e `<projeto>_` na capa.
A exclusão da conta registra as imagens em `picture_deletions`, apaga os arquivos
depois do commit e repete as pendências a cada 5 minutos, por mais 10 minutos, para
alcançar envios em andamento. Só arquivos regulares com esse prefixo são apagados;
links simbólicos ficam.
[Limpeza das imagens](../../apps/api/src/main/java/com/oriens/oriens_api/service/PictureDeletions.java) ·
[Teste da exclusão](../../apps/api/src/test/java/com/oriens/oriens_api/work/AccountDeletionPostgresTest.java)

Ao alterar formatos, confira a validação no recebimento e a lista permitida
na leitura de arquivos já armazenados. `ProfilePictureUploadTest` cobre aceitação
da imagem válida e rejeição de conteúdo disfarçado ou de extensão antiga vedada.
`ImageUploadsTest` cobre as assinaturas de imagem.
[Teste do avatar](../../apps/api/src/test/java/com/oriens/oriens_api/security/ProfilePictureUploadTest.java) ·
[Teste de formatos](../../apps/api/src/test/java/com/oriens/oriens_api/service/ImageUploadsTest.java)

## Anexos privados de tarefa

Upload binário e emissão de link exigem posse da tarefa. O serviço valida o
conteúdo e limita a imagem a 2 MiB e o vídeo a 20 MiB, com até 32 anexos por
tarefa e 256 MiB por dono. O download aceita um link assinado válido por cinco
minutos e confere o vínculo entre dono, tarefa e anexo. Trate o link como
credencial temporária e mantenha os arquivos fora do diretório estático.
[Autorização por posse](../conventions/backend/security.md#autorização-e-idor) ·
[Serviço de anexos](../../apps/api/src/main/java/com/oriens/oriens_api/service/TaskAttachmentService.java) ·
[Rotas e cabeçalhos de download](../../apps/api/src/main/java/com/oriens/oriens_api/controller/TaskAttachmentController.java) ·
[Armazenamento, backup e proxy](deploy.md#anexos-privados-de-tarefas)

`WorkApiPostgresTest` cobre posse, links inválidos ou expirados e download de
vídeo por faixa de bytes. Ao alterar a borda, confira também o teste isolado
do Nginx para upload, `Range` e proteção da assinatura nos logs.
[Teste da API](../../apps/api/src/test/java/com/oriens/oriens_api/work/WorkApiPostgresTest.java) ·
[Teste do Nginx](../../ops/nginx/README.md#teste-isolado)

## Fotos privadas da Saúde

Cada exercício customizado aceita até duas fotos, a do início e a do fim do movimento, e cada refeição
salva aceita uma, em JPG, PNG ou WebP de até 2 MB. `ImageUploads.photoType` aplica o limite e a validação dos avatares,
sem GIF. O nome do arquivo é um UUID gerado, e o nome original não é guardado.

A foto abre com um link de cinco minutos, assinado por `SignedLinks`, o mesmo código dos
anexos de tarefa. Cada tipo de arquivo assina com um prefixo próprio, então o link de um não serve
para o outro. A leitura confere de novo, no banco, o vínculo entre dono e foto: trocar ou remover a
foto invalida o link na hora. Link inválido, expirado ou de outra conta responde 404.

O ID da foto é registrado em `health_exercise_photo` ou `health_meal_photo`, e confirmado, antes de o arquivo existir. O
envio usa duas transações, uma depois da outra, para nunca segurar duas conexões do pool. A foto
trocada ou removida sai do disco logo depois do commit. `PrivatePhotoFiles.cleanup` recolhe o resto a
cada 5 minutos: apaga o arquivo e depois o registro das fotos com mais de 10 minutos que nenhuma
linha usa, o que cobre a exclusão da conta, uma falha de disco e um envio interrompido. Se o
arquivo não sai, o registro fica para a próxima tentativa. A limpeza só apaga o que está registrado;
um arquivo desconhecido fica no disco.

A foto de refeição pode ser usada por mais de uma linha, como um dia já registrado. A remoção, a limpeza e o
link consultam as tabelas de `MealPhotoFiles.TABLES`, e o arquivo fica enquanto alguma apontar para ele.
[Arquivos](../../apps/api/src/main/java/com/oriens/oriens_api/health/application/PrivatePhotoFiles.java) ·
[Links assinados](../../apps/api/src/main/java/com/oriens/oriens_api/service/SignedLinks.java) ·
[Testes de exercício](../../apps/api/src/test/java/com/oriens/oriens_api/health/HealthCustomExercisesPostgresTest.java) ·
[Testes de refeição](../../apps/api/src/test/java/com/oriens/oriens_api/health/HealthSavedMealsPostgresTest.java)
