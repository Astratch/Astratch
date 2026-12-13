const commands = {
    'command_run.runProject.name': '运行项目',
    'command_run.runProject.description': '触发"当▷点击时"积木',

    'command_run.pauseProject.name': '暂停项目',
    'command_run.pauseProject.description':
        '暂停项目中所有内容的运行\n（"一次完成积木"依然会执行到当前完成）',

    'command_run.resumeProject.name': '继续项目',
    'command_run.resumeProject.description': '取消暂停项目，恢复项目执行',

    'command_run.stopProject.name': '停止项目',
    'command_run.stopProject.description':
        '停止项目中所有内容的运行\n（"一次完成积木"依然会执行到当前完成）',

    'command_run.addBreakpointToSelectedBlock.name': '在选择的积木处加入断点',
    'command_run.addBreakpointToSelectedBlock.description':
        '在当前已选的工作区中选择的每一个积木中添加断点',

    'command_run.deleteBreakpointToSelectedBlock.name': '删除选择的积木的断点',
    'command_run.deleteBreakpointToSelectedBlock.description':
        '删除当前已选的工作区中选择的每一个积木中的断点',

    'command_project.createProject.name': '创建项目',
    'command_project.createProject.description': '创建一个新的 Astratch 项目',

    'command_project.openProject.name': '打开项目',
    'command_project.openProject.description': '打开一个存储着 Astratch 项目的 文件夹 / .aen 文件',

    'command_project.closeProject.name': '关闭项目',
    'command_project.closeProject.description': '关闭正在编辑的项目',

    'command_project.saveProject.name': '保存项目',
    'command_project.saveProject.description': '保存正在编辑的项目到 存储的文件夹 / .aen文件并导出',

    'command_project.settings.name': '设置',
    'command_project.settings.description': '编辑 Astratch 的配置',

    'command_project.themeSettings.name': '主题设置',
    'command_project.themeSettings.description': '编辑 Astratch 中的色彩和UI样式\n——“焕然一新！”',

    'command_project.shortcutSettings.name': '快捷键设置',
    'command_project.shortcutSettings.description': '编辑 Astratch 中功能的快捷键',

    'command_project.exit.name': '退出 Astratch',
    'command_project.exit.description': '退出项目，然后退出 Astratch',

    'command_edit.undo.name': '撤回',
    'command_edit.undo.description': '撤回刚刚的更改',

    'command_edit.redo.name': '重做',
    'command_edit.redo.description': '重做刚刚的更改\n"撤回刚刚的撤回"',

    'command_edit.createTargetEntity.name': '创建实体',
    'command_edit.createTargetEntity.description': '在选择的实体边创建一个实体',

    'command_edit.createTargetModule.name': '创建模块',
    'command_edit.createTargetModule.description': '在选择的模块边创建一个模块',

    'command_edit.addFolder.name': '创建文件夹',
    'command_edit.addFolder.description': '在选择的目标边创建一个文件夹',

    'command_edit.deleteSelectedTarget.name': '删除选择的目标',
    'command_edit.deleteSelectedTarget.description': '删除当前正选择的目标',

    'command_layout.openTarget.name': '打开目标...',
    'command_layout.openTarget.description': '打开一个项目里的目标',

    'command_layout.openNewWindow.name': '打开新窗口',
    'command_layout.openNewWindow.description': '打开一个新的子窗口来盛放别的东西',

    'command_layout.openTargetInNewWindow.name': '打开目标到新窗口...',
    'command_layout.openTargetInNewWindow.description': '打开一个项目里的目标作为新窗口',

    'command_layout.moveSelectedTargetToNewWindow.name': '移动正在编辑的目标到新窗口',
    'command_layout.moveSelectedTargetToNewWindow.description':
        '只限主窗口，其它窗口的目标即使在编辑也不会移动它',

    'command_layout.showSidebar.name': '展开侧边栏',
    'command_layout.showSidebar.description': '展开左侧的侧边栏',

    'command_layout.switchSidebarTo.name': '切换侧边栏到...',
    'command_layout.switchSidebarTo.description': '切换侧边栏显示的内容',

    'command_layout.showTargetsTree.name': '展开目标树',
    'command_layout.showTargetsTree.description': '展开目标树中所有的文件夹',

    'command_layout.moveWorkspaceCameraPos.name': '移动工作区的镜头位置...',
    'command_layout.moveWorkspaceCameraPos.description': '移动所选工作区的镜头位置',

    'command_help.openCreateStartPanel.name': '打开“开始”',
    'command_help.openCreateStartPanel.description': '从聚焦处打开“开始”面板',

    'command_help.about.name': '关于 Astratch',
    'command_help.about.description': '关于 Astratch 的一些信息...为什么不看看呢？',

    'command_help.document.name': '文档',
    'command_help.document.description': '关于 Astratch 的文档，尽在其中！',

    'command_help.contributors.name': '贡献者',
    'command_help.contributors.description': '看看 Astratch 的爸爸妈妈们',

    'command_help.source.name': '源码',
    'command_help.source.description': '查看 Astratch 的开源仓库',

    'command.notice.name': '通知',
    'command.notice.description': '打开通知',

    'command.focusingTab.name': '修改聚焦的标签卡',
    'command.focusingTab.description': '修改正在聚焦的标签卡',
} as const;

const menu = {
    'menu.project.name': '项目',
    'menu.edit.name': '编辑',
    'menu.run.name': '运行',
    'menu.layout.name': '布局',
    'menu.help.name': '帮助',
    'menu_runMenu.debug.name': '调试',
    'menu_project.editor.name': '编辑器',
    'menu_edit.createTarget.name': '创建目标',
    'menu_layout.ui.name': '界面',
    'menu_runMenu.run.name': '运行',
} as const;

const quickOpen = {
    'quickOpen.input.placeholder': '打开快速访问...',
    'quickOpen.target.name': '目标',
    'quickOpen.target.description': '搜索、打开项目中的目标',
    'quickOpen.block.name': '积木',
    'quickOpen.block.description': '搜索所选工作区中的积木',
    'quickOpen.command.name': '指令',
    'quickOpen.command.description': '更多可用的实用命令',
} as const;

const project = {
    'project.defaultName': '我的项目',
    'project.defaultID': 'my.project',

    'project.frameSync': '帧同步',
    'project.frameSync.description':
        '同步逻辑帧和渲染帧。\n若启用，每次逻辑帧都会等待渲染帧完成再执行。',

    'project.allowChangeImportedVar': '允许修改导入的变量',
    'project.allowChangeImportedVar.description':
        '允许修改从模块导入的变量。\n若启用，则可修改所有来自导入的变量。',

    'project.target': '目标',
    'project.module': '模块',
    'project.entity': '实体',
    'project.modules': '模块',
    'project.entities': '实体',
    'project.path': '目录',
    'project.newTarget': '新的目标',
    'project.newModule': '新的模块',
    'project.newEntity': '新的实体',
    'project.newPath': '新的目录',
    'project.unnamedTarget': '未命名的目标',
    'project.unnamedModule': '未命名的模块',
    'project.unnamedEntity': '未命名的实体',
    'project.unnamedPath': '未命名的目录',
} as const;

const tabs = {
    createProject: {
        'tab.createProject.title': '创建项目',
        'tab.createProject.name.title': '项目名称',
        'tab.createProject.name.introduce': `
这个项目的名称，它将会在各个地方作为展示使用。

除此之外，它还会在以下地方使用：

- 项目标识的自动生成
- 关于项目的交互文本

您随时可以修改项目名称。
    `,
        'tab.createProject.name.isThatYouWant': '是这样吗：{{name}}',

        'tab.createProject.path.title': '保存目录',
        'tab.createProject.path.chooseSaveMethod': '选择一个保存方式',

        'tab.createProject.path.useFolder': '使用目录保存',
        'tab.createProject.path.useFolder.introduce': `Astratch 会使用一个目录来存储您的项目，
这会带来更快的打开效率和更小的内存占用。`,
        'tab.createProject.path.useFolder.unavailable':
            '您使用的浏览器不支持"目录保存"，\n请尝试更新或切换（需基于Chromium构建）浏览器',

        'tab.createProject.path.useFile': '使用单文件保存',
        'tab.createProject.path.useFile.introduce': `Astratch 会修改/下载一个包含项目的单压缩包文件，
这会更利于共享项目，但同时会升高内存占用。`,
        'tab.createProject.path.selectFolder': '选择一个文件夹',

        'tab.createProject.settings.title': '项目设置',

        'tab.createProject.validate.title': '验证项目',
    },
    start: {
        'tab.start.title': '开始',
        'tab.start.createProject.name': '创建项目',
        'tab.start.createProjectFaster.name': '进入空项目',
        'tab.start.createProjectFaster.tip': `这会自动创建一个空项目并应用以下属性：
- 命名为"${project['project.defaultName']}"
- 使用单文件保存`,
        'tab.start.openProject.name': '打开项目',
        'tab.start.recentProject.name': '最近的项目',
        'tab.start.fromWhere.name': '从哪开始？',
    },
    editor: {
        'tab.editor.title': '编辑器-{{name}}',
    },
} as const;

const sidebar = {
    definition: {
        'sidebar.panel.name': '侧边栏',
        'sidebar.hide.name': '隐藏侧边栏',
    },
    targetsList: {
        'sidebar.targetsList.name': '目标',

        'sidebar.targetsList.createTarget.entity': '创建实体',
        'sidebar.targetsList.createTarget.module': '创建模块',
        'sidebar.targetsList.renameTarget.entity': '重命名此实体',
        'sidebar.targetsList.renameTarget.module': '重命名此模块',
        'sidebar.targetsList.renamePath': '重命名此目录',
        'sidebar.targetsList.deleteTarget.entity': '删除此实体',
        'sidebar.targetsList.deleteTarget.module': '删除此模块',
        'sidebar.targetsList.removePath': '删除此目录',
        'sidebar.targetsList.removePathAndContent': '删除子目录及其内容',
    },
} as const;

const bottomBar = {
    'bottomBar.focusingTab.hint': '正在聚焦：',
    'bottomBar.focusingTab.name': '正在聚焦的标签卡',
    'bottomBar.notice.description': '通知',
} as const;

const modal = {
    definition: {
        'modal.close.name': '关闭',
        'modal.toTab.name': '切换为标签页',
    },
    createTarget: {
        'modal.createTarget.title': '创建一个"{{name}}"',
        'modal.createTarget.tip.entity': `创建一个实体。

实体可以被绘制于屏幕上，参与显示与互动。但同时它不能直接导出数据&函数供其它目标使用。
若需要让其它目标读取其中的数据，请创建一个“模块”。
`,
        'modal.createTarget.tip.module': `创建一个模块。

模块不会被绘制于屏幕上。且它可以导出数据&函数供其它目标使用。
若需要让其显示于屏幕上，请创建一个“实体”。
`,
    },
} as const;

const workspace = {
    'workspace.panel.name': '工作区',
    'workspace.drag.tip': '松开鼠标以放置',
    'workspace.swapPanel.name': '互换面板',
    'workspace.closeTopPanel.name': '关闭上侧面板',
    'workspace.closeLeftPanel.name': '关闭左侧面板',
    'workspace.closeBottomPanel.name': '关闭下侧面板',
    'workspace.closeRightPanel.name': '关闭右侧面板',
    'workspace.switchDirection.name': '切换面板方向',
    'workspace.empty.tip': '啥也没有...',
    'workspace.parentElement.tip': '返回“{{title}}”所在的上级面板',
    'workspace.maximizeElement.tip': '将“{{title}}”单独展开',
    'workspace.closeElement.tip': '关闭“{{title}}”',
} as const;

export default {
    ...Object.assign({}, ...Object.values(tabs)),
    ...quickOpen,
    ...menu,
    ...commands,
    ...Object.assign({}, ...Object.values(sidebar)),
    ...bottomBar,
    ...Object.assign({}, ...Object.values(modal)),
    ...workspace,
    ...project,
    'button.cancel': '取消',
    'button.next': '下一步',
    'button.back': '上一步',
    'button.done': '完成',
    name: '名称',

    enabled: '已启用',
    enable: '启用',
    disable: '禁用',
    disabled: '已禁用',
} as Record<string, string>;
