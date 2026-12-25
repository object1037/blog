import { createRoute } from 'honox/factory'
import { Meta } from '../../components/meta'
import { TagList } from '../../components/tagList'
import { getPageUrl } from '../../lib/pageUrl'
import { cacheable } from '../../middlewares/cache'
import { getTags } from '../../services/db'

export default createRoute(
  cacheable({ tag: 'posts', browser: 'no-cache' }),
  async (c) => {
    const tags = await getTags(c.env.DB)

    return c.render(
      <>
        <Meta title="Tags" description="タグ一覧" url={getPageUrl(c.req.url)} />
        <TagList tags={tags} />
      </>,
      { heading: 'Tags' },
    )
  },
)
